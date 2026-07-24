/**
 * Servicio server-only: eliminación idempotente de documentación sensible vencida (Gate 3.5).
 * No toca la transacción de aprobar/rechazar. No borra el documento Firestore.
 */

import "server-only";

import { FieldValue } from "firebase-admin/firestore";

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
import { resolveDeletableStorageObject } from "@/features/verifications/schemas/resolve-deletable-storage-object";
import {
  collectSensitiveStorageReferences,
  SENSITIVE_STORAGE_FIELD_KEYS,
} from "@/features/verifications/schemas/sensitive-storage-fields";

export const DEFAULT_RETENTION_BATCH_LIMIT = 50;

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
  limit?: number;
  olderThanDays?: number;
  now?: Date;
  storage?: RetentionStorageAdapter;
  expectedBucket?: string;
  /** Si se define, solo procesa verificaciones de ese uid (p. ej. fixture). */
  onlyUserId?: string;
};

export type RetentionRunSummary = {
  dryRun: boolean;
  olderThanDays: number;
  cutoffIso: string;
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
 * Elimina un objeto y normaliza 404 vía getMetadata si ignoreNotFound no alcanza.
 */
async function deleteObjectWithIdempotency(
  adapter: RetentionStorageAdapter,
  bucket: string,
  objectPath: string,
): Promise<RetentionDeleteObjectResult> {
  const first = await adapter.deleteObject(bucket, objectPath);
  if (first === "deleted") {
    // Con ignoreNotFound, "deleted" puede significar también ya inexistente.
    return "deleted";
  }

  return first;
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

      // Limpiar siempre los campos primarios presentes o ya vaciados.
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
 * Ejecuta un lote de retención sobre identity_verifications revisadas.
 */
export async function deleteExpiredVerificationDocuments(
  options: DeleteExpiredVerificationDocumentsOptions = {},
): Promise<RetentionRunSummary> {
  const dryRun = options.dryRun === true;
  const olderThanDays = parseOlderThanDays(
    options.olderThanDays,
    DEFAULT_RETENTION_OLDER_THAN_DAYS,
  );
  const limit =
    typeof options.limit === "number" && options.limit >= 1
      ? Math.min(Math.floor(options.limit), 200)
      : DEFAULT_RETENTION_BATCH_LIMIT;
  const now = options.now ?? new Date();
  const cutoff = computeRetentionCutoffUtc(now, olderThanDays);
  const expectedBucket =
    options.expectedBucket ?? getClientEnv().NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET ?? "";
  const storage = options.storage ?? createFirebaseRetentionStorageAdapter();
  const onlyUserId =
    typeof options.onlyUserId === "string" && options.onlyUserId.trim().length > 0
      ? options.onlyUserId.trim()
      : null;

  const summary: RetentionRunSummary = {
    dryRun,
    olderThanDays,
    cutoffIso: cutoff.toISOString(),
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

  const firestore = getFirebaseAdminFirestore();
  const snapshot = onlyUserId
    ? await firestore
        .collection("users")
        .doc(onlyUserId)
        .collection("identity_verifications")
        .where("status", "in", [...RETENTION_REVIEWED_STATUSES])
        .limit(limit)
        .get()
    : await firestore
        .collectionGroup("identity_verifications")
        .where("status", "in", [...RETENTION_REVIEWED_STATUSES])
        .limit(limit)
        .get();

  summary.evaluated = snapshot.size;

  console.info("[retention] run started", {
    dryRun,
    olderThanDays,
    limit,
    onlyUserId: onlyUserId ? maskUserId(onlyUserId) : undefined,
    evaluated: summary.evaluated,
  });

  for (const doc of snapshot.docs) {
    const data = doc.data() as Record<string, unknown>;
    const userId = doc.ref.parent.parent?.id;
    if (!userId) {
      summary.skipped += 1;
      continue;
    }

    if (onlyUserId && userId !== onlyUserId) {
      summary.skipped += 1;
      continue;
    }

    const reason = evaluateRetentionEligibility(data, cutoff);
    if (reason !== "eligible") {
      summary.skipped += 1;
      continue;
    }

    summary.eligible += 1;
    await processEligibleVerification({
      dryRun,
      expectedBucket,
      storage,
      userId,
      verificationId: doc.id,
      data,
      cutoff,
      summary,
    });
  }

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
  });

  return summary;
}

export { parseOlderThanDays, DEFAULT_RETENTION_OLDER_THAN_DAYS };
