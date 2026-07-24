/**
 * Servicio server-only: listado de verificaciones pendientes (solo lectura).
 * Usa collectionGroup sobre identity_verifications (subcolección bajo users/{uid}).
 */

import "server-only";

import { PENDING_VERIFICATION_STATUS } from "@/features/verifications/types/verification";
import { normalizePendingVerification } from "@/features/verifications/schemas/normalize-verification";
import { PendingVerificationListItem } from "@/features/verifications/types/verification";
import { getFirebaseAdminFirestore } from "@/lib/firebase/admin";
import { AppError } from "@/lib/errors/app-error";

/** Límite de seguridad para Gate 3.1 (sin paginación). */
export const PENDING_VERIFICATIONS_QUERY_LIMIT = 50;

export type ListPendingVerificationsResult =
  | { status: "ok"; items: PendingVerificationListItem[] }
  | { status: "error"; code: string };

type ListPendingStage =
  | "init_firestore"
  | "query_identity_verifications"
  | "enrich_users"
  | "normalize"
  | "unknown";

/**
 * Extrae un código Firebase/gRPC si el error lo expone, sin volcar el objeto completo.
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
 * Log temporal de diagnóstico (Gate 3.1). Sin documentos, PII ni secretos.
 */
function logListPendingFailure(stage: ListPendingStage, error: unknown): void {
  const isError = error instanceof Error;
  const enumerableKeys =
    typeof error === "object" && error !== null ? Object.keys(error) : [];

  console.error("[verifications] listPendingVerifications failed", {
    stage,
    isError,
    name: isError ? error.name : undefined,
    message: isError ? error.message : String(error),
    code: readErrorCode(error),
    mappedCode: error instanceof AppError ? error.code : undefined,
    constructor:
      typeof error === "object" && error !== null
        ? error.constructor?.name
        : typeof error,
    keys: enumerableKeys,
    stack:
      process.env.NODE_ENV === "development" && isError ? error.stack : undefined,
  });
}

/**
 * Clasifica errores de Firestore sin filtrar datos sensibles al caller de UI.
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

  return new AppError("No se pudieron leer las verificaciones pendientes.", {
    code: "FIRESTORE_READ_FAILED",
    statusCode: 500,
    cause: error,
  });
}

/**
 * Ordena por fecha de envío descendente; sin fecha al final.
 */
function sortBySubmittedAtDesc(
  items: PendingVerificationListItem[],
): PendingVerificationListItem[] {
  return [...items].sort((left, right) => {
    const leftTime = left.submittedAt?.getTime() ?? 0;
    const rightTime = right.submittedAt?.getTime() ?? 0;
    return rightTime - leftTime;
  });
}

/**
 * Lista verificaciones con status pendiente de revisión.
 * No usa orderBy remoto para evitar índice compuesto en este Gate;
 * ordena en memoria sobre el lote limitado.
 */
export async function listPendingVerifications(): Promise<ListPendingVerificationsResult> {
  let stage: ListPendingStage = "unknown";

  try {
    stage = "init_firestore";
    const firestore = getFirebaseAdminFirestore();

    // Estructura auditada: users/{uid}/identity_verifications/{id}
    // Collection group permite filtrar todas las subcolecciones con ese nombre.
    stage = "query_identity_verifications";
    const snapshot = await firestore
      .collectionGroup("identity_verifications")
      .where("status", "==", PENDING_VERIFICATION_STATUS)
      .limit(PENDING_VERIFICATIONS_QUERY_LIMIT)
      .get();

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
    const items: PendingVerificationListItem[] = [];
    for (const verification of rawVerifications) {
      const uid =
        typeof verification.data.uid === "string"
          ? verification.data.uid
          : typeof verification.data.user_id === "string"
            ? verification.data.user_id
            : null;

      const normalized = normalizePendingVerification(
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

    return {
      status: "ok",
      items: sortBySubmittedAtDesc(items),
    };
  } catch (error) {
    logListPendingFailure(stage, error);
    const mapped = mapFirestoreError(error);

    return {
      status: "error",
      code: mapped.code,
    };
  }
}
