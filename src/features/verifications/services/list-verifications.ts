/**
 * Servicio server-only: historial de verificaciones con filtros (Gate 3.4).
 * collectionGroup + where status (si aplica); orden y q/fechas en memoria sobre el lote.
 */

import "server-only";

import type { Query } from "firebase-admin/firestore";

import {
  filterVerificationListItemsByDateRange,
  filterVerificationListItemsByQuery,
  normalizeSearchQuery,
  sortVerificationListItems,
  VerificationListFilters,
  VERIFICATION_LIST_QUERY_LIMIT,
} from "@/features/verifications/schemas/verification-list-filters";
import { normalizeVerificationListItem } from "@/features/verifications/schemas/normalize-verification-list-item";
import { VerificationListItem } from "@/features/verifications/types/verification";
import { getFirebaseAdminFirestore } from "@/lib/firebase/admin";
import { AppError } from "@/lib/errors/app-error";

export type ListVerificationsResult =
  | {
      status: "ok";
      items: VerificationListItem[];
      fetchedCount: number;
      limit: number;
      searchAppliedLocally: boolean;
      dateFilterAppliedLocally: boolean;
    }
  | { status: "error"; code: string };

type ListStage =
  | "init_firestore"
  | "query_identity_verifications"
  | "enrich_users"
  | "normalize"
  | "unknown";

export {
  filterVerificationListItemsByDateRange,
  filterVerificationListItemsByQuery,
  sortVerificationListItems,
};

/**
 * Extrae código de error seguro.
 */
function readErrorCode(error: unknown): string | undefined {
  if (typeof error !== "object" || error === null || !("code" in error)) {
    return undefined;
  }

  const code = (error as { code: unknown }).code;
  if (typeof code === "string" || typeof code === "number") {
    return String(code);
  }

  return undefined;
}

/**
 * Log técnico sin PII.
 */
function logListFailure(stage: ListStage, error: unknown): void {
  console.error("[verifications] listVerifications failed", {
    stage,
    isError: error instanceof Error,
    name: error instanceof Error ? error.name : undefined,
    message: error instanceof Error ? error.message : String(error),
    code: readErrorCode(error),
    mappedCode: error instanceof AppError ? error.code : undefined,
  });
}

/**
 * Clasifica errores Firestore.
 */
function mapFirestoreError(error: unknown): AppError {
  if (error instanceof AppError) {
    return error;
  }

  const message =
    typeof error === "object" &&
    error !== null &&
    "message" in error &&
    typeof error.message === "string"
      ? error.message
      : "";
  const code = readErrorCode(error) ?? "";

  if (
    message.includes("FAILED_PRECONDITION") ||
    message.toLowerCase().includes("requires an index") ||
    code === "failed-precondition" ||
    code === "9"
  ) {
    return new AppError("Consulta de verificaciones requiere un índice de Firestore.", {
      code: "FIRESTORE_INDEX_REQUIRED",
      statusCode: 500,
      cause: error,
    });
  }

  if (
    message.toLowerCase().includes("permission") ||
    message.includes("PERMISSION_DENIED") ||
    code === "permission-denied" ||
    code === "7"
  ) {
    return new AppError("Permiso denegado al leer verificaciones.", {
      code: "FIRESTORE_PERMISSION_DENIED",
      statusCode: 500,
      cause: error,
    });
  }

  return new AppError("No se pudieron leer las verificaciones.", {
    code: "FIRESTORE_READ_FAILED",
    statusCode: 500,
    cause: error,
  });
}

/**
 * Lista verificaciones según filtros validados.
 * Sin orderBy remoto (evita índices compuestos nuevos); límite fijo.
 */
export async function listVerifications(
  filters: VerificationListFilters,
): Promise<ListVerificationsResult> {
  let stage: ListStage = "unknown";

  try {
    stage = "init_firestore";
    const firestore = getFirebaseAdminFirestore();

    stage = "query_identity_verifications";
    let query: Query = firestore.collectionGroup("identity_verifications");

    if (filters.status !== "all") {
      query = query.where("status", "==", filters.status);
    }

    const snapshot = await query.limit(VERIFICATION_LIST_QUERY_LIMIT).get();

    const userIds = new Set<string>();
    const rawVerifications = snapshot.docs.map((doc) => {
      const data = doc.data() as Record<string, unknown>;
      const uid =
        typeof data.uid === "string"
          ? data.uid
          : typeof data.user_id === "string"
            ? data.user_id
            : null;
      if (uid && uid.trim().length > 0) {
        userIds.add(uid.trim());
      }

      return {
        id: doc.id,
        data,
        documentCreateTime: doc.createTime?.toDate() ?? null,
      };
    });

    stage = "enrich_users";
    const userRefs = [...userIds].map((userId) => firestore.collection("users").doc(userId));
    const userSnapshots =
      userRefs.length > 0 ? await firestore.getAll(...userRefs) : [];

    const usersById = new Map<string, Record<string, unknown> | null>();
    for (const userSnap of userSnapshots) {
      usersById.set(
        userSnap.id,
        userSnap.exists ? (userSnap.data() as Record<string, unknown>) : null,
      );
    }

    stage = "normalize";
    let items: VerificationListItem[] = [];
    for (const verification of rawVerifications) {
      const uid =
        typeof verification.data.uid === "string"
          ? verification.data.uid
          : typeof verification.data.user_id === "string"
            ? verification.data.user_id
            : null;

      const normalized = normalizeVerificationListItem(
        {
          id: verification.id,
          data: verification.data,
          documentCreateTime: verification.documentCreateTime,
        },
        { data: uid ? (usersById.get(uid) ?? null) : null },
      );

      if (normalized) {
        items.push(normalized);
      }
    }

    const searchAppliedLocally = normalizeSearchQuery(filters.q).length > 0;
    const dateFilterAppliedLocally = Boolean(filters.dateFrom || filters.dateTo);

    items = sortVerificationListItems(items, filters.status);
    items = filterVerificationListItemsByQuery(items, filters.q);
    items = filterVerificationListItemsByDateRange(items, filters.dateFrom, filters.dateTo);

    return {
      status: "ok",
      items,
      fetchedCount: snapshot.size,
      limit: VERIFICATION_LIST_QUERY_LIMIT,
      searchAppliedLocally,
      dateFilterAppliedLocally,
    };
  } catch (error) {
    logListFailure(stage, error);
    const mapped = mapFirestoreError(error);
    return { status: "error", code: mapped.code };
  }
}
