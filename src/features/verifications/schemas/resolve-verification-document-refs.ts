/**
 * Resolución de referencias crudas de documentos de verificación (frente, dorso, selfie).
 * Sin Firebase: testeable. El dorso canónico es dni_back_path; aliases legacy se toleran.
 */

import {
  VerificationDocumentView,
} from "@/features/verifications/types/verification";

export type VerificationDocumentRawReferences = {
  selfie: unknown;
  dniFront: unknown;
  dniBack: unknown;
};

export type VerificationDocumentViewsBundle = {
  selfie: VerificationDocumentView;
  dniFront: VerificationDocumentView;
  dniBack: VerificationDocumentView;
};

/**
 * Indica si la documentación sensible ya fue eliminada por política.
 */
export function areVerificationDocumentsDeleted(documentsDeletedAt: unknown): boolean {
  return documentsDeletedAt !== null && documentsDeletedAt !== undefined;
}

/**
 * Selecciona las referencias Storage del documento Firestore.
 * Frente: dni_photo_path (canónico) + aliases.
 * Dorso: dni_back_path (canónico) + aliases legacy.
 */
export function resolveVerificationDocumentRawReferences(
  data: Record<string, unknown>,
): VerificationDocumentRawReferences {
  return {
    selfie: data.selfie_path,
    dniFront:
      data.dni_photo_path ?? data.dni_front_path ?? data.dni_frente_path,
    dniBack:
      data.dni_back_path ?? data.dni_dorso_path ?? data.dni_photo_back_path,
  };
}

/**
 * Vistas degradadas cuando documents_deleted_at está presente (sin Signed URLs).
 */
export function createDeletedByPolicyDocumentViews(): VerificationDocumentViewsBundle {
  return {
    selfie: { slot: "selfie", status: "deleted_by_policy" },
    dniFront: { slot: "dni_front", status: "deleted_by_policy" },
    dniBack: { slot: "dni_back", status: "deleted_by_policy" },
  };
}
