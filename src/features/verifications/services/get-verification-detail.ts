/**
 * Servicio server-only: detalle de una verificación (solo lectura).
 * Resuelve users/{uid}/identity_verifications/{id} vía identificador opaco de ruta.
 */

import "server-only";

import { decodeVerificationRouteId } from "@/features/verifications/lib/verification-route-id";
import { normalizeVerificationDetail } from "@/features/verifications/schemas/normalize-verification-detail";
import { createVerificationDocumentView } from "@/features/verifications/services/create-verification-document-view";
import { VerificationDetail } from "@/features/verifications/types/verification";
import { getFirebaseAdminFirestore } from "@/lib/firebase/admin";
import { AppError } from "@/lib/errors/app-error";

export type GetVerificationDetailResult =
  | { status: "ok"; detail: VerificationDetail }
  | { status: "not_found" }
  | { status: "invalid_id" }
  | { status: "error"; code: string };

type DetailStage =
  | "decode_route"
  | "init_firestore"
  | "read_verification"
  | "read_user"
  | "sign_documents"
  | "normalize"
  | "unknown";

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
 * Log técnico sin PII ni paths.
 */
function logDetailFailure(stage: DetailStage, error: unknown): void {
  console.error("[verifications] getVerificationDetail failed", {
    stage,
    isError: error instanceof Error,
    name: error instanceof Error ? error.name : undefined,
    message: error instanceof Error ? error.message : String(error),
    code: readErrorCode(error),
    mappedCode: error instanceof AppError ? error.code : undefined,
    constructor:
      typeof error === "object" && error !== null
        ? error.constructor?.name
        : typeof error,
  });
}

/**
 * Obtiene el detalle de verificación a partir del parámetro de ruta opaco.
 */
export async function getVerificationDetail(
  routeId: string,
): Promise<GetVerificationDetailResult> {
  let stage: DetailStage = "unknown";

  try {
    stage = "decode_route";
    const parts = decodeVerificationRouteId(routeId);
    if (!parts) {
      return { status: "invalid_id" };
    }

    stage = "init_firestore";
    const firestore = getFirebaseAdminFirestore();

    stage = "read_verification";
    const verificationRef = firestore
      .collection("users")
      .doc(parts.userId)
      .collection("identity_verifications")
      .doc(parts.verificationId);
    const verificationSnap = await verificationRef.get();

    if (!verificationSnap.exists) {
      return { status: "not_found" };
    }

    const verificationData = verificationSnap.data() as Record<string, unknown>;
    const uidFromDoc =
      typeof verificationData.uid === "string" ? verificationData.uid.trim() : null;

    // Evitar que un token manipulado apunte a otro usuario si el doc declara otro uid.
    if (uidFromDoc && uidFromDoc !== parts.userId) {
      return { status: "not_found" };
    }

    stage = "read_user";
    const userSnap = await firestore.collection("users").doc(parts.userId).get();

    stage = "sign_documents";
    const documentsDeletedAt = verificationData.documents_deleted_at;
    const documentsAlreadyDeleted =
      documentsDeletedAt !== null && documentsDeletedAt !== undefined;

    const [selfie, dniFront, dniBack] = documentsAlreadyDeleted
      ? [
          { slot: "selfie" as const, status: "deleted_by_policy" as const },
          { slot: "dni_front" as const, status: "deleted_by_policy" as const },
          { slot: "dni_back" as const, status: "deleted_by_policy" as const },
        ]
      : await Promise.all([
          createVerificationDocumentView("selfie", verificationData.selfie_path),
          createVerificationDocumentView(
            "dni_front",
            verificationData.dni_photo_path ??
              verificationData.dni_front_path ??
              verificationData.dni_frente_path,
          ),
          createVerificationDocumentView(
            "dni_back",
            verificationData.dni_back_path ??
              verificationData.dni_dorso_path ??
              verificationData.dni_photo_back_path,
          ),
        ]);

    stage = "normalize";
    const detail = normalizeVerificationDetail(
      {
        id: verificationSnap.id,
        data: verificationData,
        documentCreateTime: verificationSnap.createTime?.toDate() ?? null,
      },
      {
        exists: userSnap.exists,
        data: userSnap.exists ? (userSnap.data() as Record<string, unknown>) : null,
      },
      { selfie, dniFront, dniBack },
      parts.userId,
    );

    if (!detail) {
      return { status: "not_found" };
    }

    return { status: "ok", detail };
  } catch (error) {
    logDetailFailure(stage, error);
    if (error instanceof AppError) {
      return { status: "error", code: error.code };
    }

    return { status: "error", code: "FIRESTORE_READ_FAILED" };
  }
}
