/**
 * Servicio server-only: eliminación idempotente de documentación sensible vencida (Gate 3.5).
 * Consulta por status + reviewed_at <= cutoff, paginación por cursor, oldest-first.
 * No toca la transacción de aprobar/rechazar. No borra el documento Firestore.
 */

import "server-only";

import { FieldValue, Timestamp } from "firebase-admin/firestore";
import type { Query } from "firebase-admin/firestore";

import { getClientEnv } from "@/lib/env/client";
import { getFirebaseAdminFirestore, getFirebaseAdminStorage } from "@/lib/firebase/admin";
import { maskUserId } from "@/features/verifications/schemas/normalize-verification";
import {
  computeRetentionCutoffUtc,
  DEFAULT_RETENTION_OLDER_THAN_DAYS,
  evaluateRetentionEligibility,
  isRetentionEligible,
  parseOlderThanDays,
  RETENTION_REVIEWED_STATUSES,
} from "@/features/verifications/schemas/retention-eligibility";
import {
  DEFAULT_RETENTION_MAX_DOCUMENTS_PER_RUN,
  DEFAULT_RETENTION_PAGE_SIZE,
  iterateRetentionCandidates,
  resolveRetentionMaxDocumentsPerRun,
  resolveRetentionPageSize,
  RetentionCandidateQueryPort,
} from "@/features/verifications/schemas/retention-candidate-query";
import { resolveDeletableStorageObject } from "@/features/verifications/schemas/resolve-deletable-storage-object";
import {
  collectSensitiveStorageReferences,
  SENSITIVE_STORAGE_FIELD_KEYS,
} from "@/features/verifications/schemas/sensitive-storage-fields";

/** @deprecated Usar DEFAULT_RETENTION_PAGE_SIZE; se mantiene por compatibilidad CLI. */
export const DEFAULT_RETENTION_BATCH_LIMIT = DEFAULT_RETENTION_PAGE_SIZE;

export type RetentionDeleteObjectResult =
  | "deleted"
  | "already_gone"
  | "invalid_ref"
  | "error";

export type RetentionStorageAdapter = {
  deleteObject: (bucket: string, objectPath: string) => Promise<RetentionDeleteObjectResult>;
};

export type DeleteExpiredVerificationDocumentsOptions = {
  dryRun?: boolean;
  /** Tamaño de página Firestore (antes: limit del lote único). */
  limit?: number;
  /** Tope de documentos leídos en esta ejecución (páginas × status). */
  maxDocumentsPerRun?: number;
  olderThanDays?: number;
  now?: Date;
  storage?: RetentionStorageAdapter;
  expectedBucket?: string;
  /** Si se define, solo procesa verificaciones de ese uid (p. ej. fixture). */
  onlyUserId?: string;
  /** Puerto de consulta (tests). Por defecto Firestore Admin. */
  candidateQuery?: RetentionCandidateQueryPort;
};

export type RetentionRunSummary = {
  dryRun: boolean;
  olderThanDays: number;
  cutoffIso: string;
  pageSize: number;
  maxDocumentsPerRun: number;
  pagesFetched: number;
  hasMore: boolean;
  evaluated: number;
  eligible: number;
  processed: number;
  markedDeleted: number;
  skipped: number;
  invalidRefs: number;
  storageDeleted: number;
  storageAlreadyGone: number;
  errors: number;
};

/**
 * Adapter Storage Admin por defecto.
 */
export function createFirebaseRetentionStorageAdapter(): RetentionStorageAdapter {
  return {
    async deleteObject(bucket, objectPath) {
      try {
        const file = getFirebaseAdminStorage().bucket(bucket).file(objectPath);
        const [exists] = await file.exists();
        if (!exists) {
          return "already_gone";
        }

        await file.delete();
        return "deleted";
      } catch (error) {
        const code =
          typeof error === "object" &&
          error !== null &&
          "code" in error &&
          (typeof (error as { code: unknown }).code === "string" ||
            typeof (error as { code: unknown }).code === "number")
            ? String((error as { code: string | number }).code)
            : "";

        if (code === "404" || code === "not-found" || code.toLowerCase().includes("notfound")) {
          return "already_gone";
        }

        console.error("[retention] storage delete failed", {
          code: code || undefined,
          name: error instanceof Error ? error.name : undefined,
        });
        return "error";
      }
    },
  };
}

/**
 * Puerto Firestore: un status por consulta + reviewed_at <= cutoff + orderBy ASC + cursor.
 */
export function createFirebaseRetentionCandidateQueryPort(): RetentionCandidateQueryPort {
  return {
    async fetchPage(params) {
      const firestore = getFirebaseAdminFirestore();
      const cutoffTimestamp = Timestamp.fromDate(params.cutoff);

      let query: Query = params.onlyUserId
        ? firestore
            .collection("users")
            .doc(params.onlyUserId)
            .collection("identity_verifications")
        : firestore.collectionGroup("identity_verifications");

      query = query
        .where("status", "==", params.status)
        .where("reviewed_at", "<=", cutoffTimestamp)
        .orderBy("reviewed_at", "asc")
        .limit(params.pageSize);

      if (params.cursor) {
        query = query.startAfter(params.cursor);
      }

      const snapshot = await query.get();
      const documents = [];

      for (const doc of snapshot.docs) {
        const userId = doc.ref.parent.parent?.id;
        if (!userId) {
          continue;
        }

        documents.push({
          id: doc.id,
          userId,
          data: doc.data() as Record<string, unknown>,
        });
      }

      const lastDoc = snapshot.docs[snapshot.docs.length - 1];
      const nextCursor =
        snapshot.size === params.pageSize && lastDoc !== undefined ? lastDoc : null;

      return { documents, nextCursor };
    },
  };
}

/**
 * Elimina un objeto y normaliza resultados idempotentes.
 */
async function deleteObjectWithIdempotency(
  adapter: RetentionStorageAdapter,
  bucket: string,
  objectPath: string,
): Promise<RetentionDeleteObjectResult> {
  return adapter.deleteObject(bucket, objectPath);
}

/**
 * Procesa un documento elegible: borra Storage y marca Firestore si corresponde.
 */
async function processEligibleVerification(params: {
  dryRun: boolean;
  expectedBucket: string;
  storage: RetentionStorageAdapter;
  userId: string;
  verificationId: string;
  data: Record<string, unknown>;
  cutoff: Date;
  summary: RetentionRunSummary;
}): Promise<void> {
  const refs = collectSensitiveStorageReferences(params.data);
  let hasError = false;
  let hasInvalid = false;
  const fieldsToClear = new Set<string>();

  for (const ref of refs) {
    const resolved = resolveDeletableStorageObject(ref.value, params.expectedBucket);
    if (resolved.status === "empty") {
      fieldsToClear.add(ref.field);
      continue;
    }

    if (resolved.status === "rejected") {
      hasInvalid = true;
      params.summary.invalidRefs += 1;
      continue;
    }

    if (params.dryRun) {
      params.summary.storageDeleted += 1;
      fieldsToClear.add(ref.field);
      continue;
    }

    const deleteResult = await deleteObjectWithIdempotency(
      params.storage,
      resolved.bucket,
      resolved.objectPath,
    );

    if (deleteResult === "deleted") {
      params.summary.storageDeleted += 1;
      fieldsToClear.add(ref.field);
    } else if (deleteResult === "already_gone") {
      params.summary.storageAlreadyGone += 1;
      fieldsToClear.add(ref.field);
    } else if (deleteResult === "invalid_ref") {
      hasInvalid = true;
      params.summary.invalidRefs += 1;
    } else {
      hasError = true;
      params.summary.errors += 1;
    }
  }

  // Referencias inválidas o errores temporales: no marcar documents_deleted_at.
  if (hasError || hasInvalid) {
    params.summary.skipped += 1;
    console.error("[retention] document not marked", {
      reason: hasError ? "storage_error" : "invalid_ref",
      userMasked: maskUserId(params.userId),
      verificationMasked: maskUserId(params.verificationId),
    });
    return;
  }

  if (params.dryRun) {
    params.summary.markedDeleted += 1;
    params.summary.processed += 1;
    return;
  }

  const firestore = getFirebaseAdminFirestore();
  const verificationRef = firestore
    .collection("users")
    .doc(params.userId)
    .collection("identity_verifications")
    .doc(params.verificationId);

  try {
    await firestore.runTransaction(async (transaction) => {
      const snap = await transaction.get(verificationRef);
      if (!snap.exists) {
        return;
      }

      const current = snap.data() as Record<string, unknown>;
      if (current.documents_deleted_at !== null && current.documents_deleted_at !== undefined) {
        return;
      }

      if (!isRetentionEligible(current, params.cutoff)) {
        return;
      }

      const updatePayload: Record<string, unknown> = {
        documents_deleted_at: FieldValue.serverTimestamp(),
      };

      for (const field of SENSITIVE_STORAGE_FIELD_KEYS) {
        if (field in current || fieldsToClear.has(field)) {
          updatePayload[field] = FieldValue.delete();
        }
      }

      for (const field of fieldsToClear) {
        updatePayload[field] = FieldValue.delete();
      }

      transaction.update(verificationRef, updatePayload);
    });

    params.summary.markedDeleted += 1;
    params.summary.processed += 1;
  } catch (error) {
    params.summary.errors += 1;
    params.summary.skipped += 1;
    console.error("[retention] firestore mark failed", {
      name: error instanceof Error ? error.name : undefined,
      userMasked: maskUserId(params.userId),
      verificationMasked: maskUserId(params.verificationId),
    });
  }
}

/**
 * Ejecuta retención sobre candidatos con reviewed_at vencido (paginado).
 */
export async function deleteExpiredVerificationDocuments(
  options: DeleteExpiredVerificationDocumentsOptions = {},
): Promise<RetentionRunSummary> {
  const dryRun = options.dryRun === true;
  const olderThanDays = parseOlderThanDays(
    options.olderThanDays,
    DEFAULT_RETENTION_OLDER_THAN_DAYS,
  );
  const pageSize = resolveRetentionPageSize(options.limit, DEFAULT_RETENTION_PAGE_SIZE);
  const maxDocumentsPerRun = resolveRetentionMaxDocumentsPerRun(
    options.maxDocumentsPerRun,
    DEFAULT_RETENTION_MAX_DOCUMENTS_PER_RUN,
  );
  const now = options.now ?? new Date();
  const cutoff = computeRetentionCutoffUtc(now, olderThanDays);
  const expectedBucket =
    options.expectedBucket ?? getClientEnv().NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET ?? "";
  const storage = options.storage ?? createFirebaseRetentionStorageAdapter();
  const candidateQuery =
    options.candidateQuery ?? createFirebaseRetentionCandidateQueryPort();
  const onlyUserId =
    typeof options.onlyUserId === "string" && options.onlyUserId.trim().length > 0
      ? options.onlyUserId.trim()
      : null;

  const summary: RetentionRunSummary = {
    dryRun,
    olderThanDays,
    cutoffIso: cutoff.toISOString(),
    pageSize,
    maxDocumentsPerRun,
    pagesFetched: 0,
    hasMore: false,
    evaluated: 0,
    eligible: 0,
    processed: 0,
    markedDeleted: 0,
    skipped: 0,
    invalidRefs: 0,
    storageDeleted: 0,
    storageAlreadyGone: 0,
    errors: 0,
  };

  if (!expectedBucket) {
    summary.errors += 1;
    console.error("[retention] missing storage bucket configuration");
    return summary;
  }

  console.info("[retention] run started", {
    dryRun,
    olderThanDays,
    pageSize,
    maxDocumentsPerRun,
    onlyUserId: onlyUserId ? maskUserId(onlyUserId) : undefined,
    statuses: RETENTION_REVIEWED_STATUSES,
  });

  const iteration = await iterateRetentionCandidates(
    candidateQuery,
    {
      cutoff,
      pageSize,
      maxDocumentsPerRun,
      onlyUserId,
    },
    async (document) => {
      const reason = evaluateRetentionEligibility(document.data, cutoff);
      if (reason !== "eligible") {
        summary.skipped += 1;
        return;
      }

      summary.eligible += 1;
      await processEligibleVerification({
        dryRun,
        expectedBucket,
        storage,
        userId: document.userId,
        verificationId: document.id,
        data: document.data,
        cutoff,
        summary,
      });
    },
  );

  summary.evaluated = iteration.evaluated;
  summary.pagesFetched = iteration.pagesFetched;
  summary.hasMore = iteration.hasMore;

  console.info("[retention] run finished", {
    dryRun: summary.dryRun,
    evaluated: summary.evaluated,
    eligible: summary.eligible,
    processed: summary.processed,
    markedDeleted: summary.markedDeleted,
    skipped: summary.skipped,
    invalidRefs: summary.invalidRefs,
    storageDeleted: summary.storageDeleted,
    storageAlreadyGone: summary.storageAlreadyGone,
    errors: summary.errors,
    pagesFetched: summary.pagesFetched,
    hasMore: summary.hasMore,
  });

  return summary;
}

export {
  parseOlderThanDays,
  DEFAULT_RETENTION_OLDER_THAN_DAYS,
  DEFAULT_RETENTION_PAGE_SIZE,
  DEFAULT_RETENTION_MAX_DOCUMENTS_PER_RUN,
};
