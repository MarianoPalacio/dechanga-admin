/**
 * Generación de Signed URLs de lectura corta para documentos de verificación.
 * No registra paths, tokens ni URLs.
 */

import "server-only";

import { getClientEnv } from "@/lib/env/client";
import { getFirebaseAdminStorage } from "@/lib/firebase/admin";
import { resolveDocumentStorageRef } from "@/features/verifications/schemas/resolve-document-storage-ref";
import {
  VerificationDocumentSlot,
  VerificationDocumentView,
  VERIFICATION_SIGNED_URL_TTL_MS,
} from "@/features/verifications/types/verification";

/**
 * Crea una vista de documento con Signed URL temporal, o estado degradado.
 */
export async function createVerificationDocumentView(
  slot: VerificationDocumentSlot,
  rawReference: unknown,
): Promise<VerificationDocumentView> {
  const resolved = resolveDocumentStorageRef(
    rawReference,
    getClientEnv().NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  );

  if (resolved.status === "empty") {
    return { slot, status: "missing" };
  }

  if (resolved.status === "unsupported") {
    return { slot, status: "unsupported" };
  }

  try {
    const expiresAt = new Date(Date.now() + VERIFICATION_SIGNED_URL_TTL_MS);
    const file = getFirebaseAdminStorage().bucket(resolved.bucket).file(resolved.objectPath);
    const [signedUrl] = await file.getSignedUrl({
      action: "read",
      expires: expiresAt,
    });

    if (typeof signedUrl !== "string" || signedUrl.length === 0) {
      return { slot, status: "inaccessible" };
    }

    return {
      slot,
      status: "available",
      signedUrl,
      expiresAt,
    };
  } catch (error) {
    console.error("[verifications] signed URL failed", {
      slot,
      code:
        typeof error === "object" &&
        error !== null &&
        "code" in error &&
        (typeof error.code === "string" || typeof error.code === "number")
          ? String(error.code)
          : undefined,
      name: error instanceof Error ? error.name : undefined,
    });
    return { slot, status: "inaccessible" };
  }
}
