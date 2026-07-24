/**
 * Tipos del dominio de verificaciones de identidad (vista administrativa).
 * Basados en la estructura auditada de FlutterFlow / documentos reales Gate 3.2.
 */

/** Estados válidos en la app móvil (documentados). */
export const VERIFICATION_STATUSES = ["pending_review", "approved", "rejected"] as const;

export type VerificationStatus = (typeof VERIFICATION_STATUSES)[number];

/**
 * Estado que el listado de Gate 3.1 trata como pendiente de revisión.
 * Nota: el enunciado de Gate 3.1 mencionó "pending"; la documentación del proyecto
 * define el valor real como "pending_review".
 */
export const PENDING_VERIFICATION_STATUS: VerificationStatus = "pending_review";

/** Duración de Signed URLs de lectura (Gate 3.2). */
export const VERIFICATION_SIGNED_URL_TTL_MS = 5 * 60 * 1000;

/** Fila normalizada para la UI de listado (sin DNI, paths ni datos sensibles). */
export type PendingVerificationListItem = {
  id: string;
  /** Parámetro opaco para /verifications/[id] (uid + verificationId). */
  routeId: string;
  userId: string;
  status: VerificationStatus;
  /** Instantánea de envío/aceptación más confiable disponible, o null. */
  submittedAt: Date | null;
  displayName: string;
  email: string | null;
};

/** Fila del historial administrativo (Gate 3.4). */
export type VerificationListItem = {
  id: string;
  routeId: string;
  userId: string;
  maskedUserId: string;
  status: VerificationStatus;
  displayName: string;
  email: string | null;
  /** Fecha de presentación (pending / fallback). */
  submittedAt: Date | null;
  /** Fecha de revisión (approved/rejected). */
  reviewedAt: Date | null;
  /** Fecha mostrada según estado. */
  displayAt: Date | null;
  reviewedByMasked: string | null;
  reviewNotesSummary: string;
  /** True si documents_deleted_at está presente. */
  documentsDeleted: boolean;
};

export type VerificationDocumentSlot = "selfie" | "dni_front" | "dni_back";

export type VerificationDocumentView =
  | {
      slot: VerificationDocumentSlot;
      status: "available";
      signedUrl: string;
      expiresAt: Date;
    }
  | {
      slot: VerificationDocumentSlot;
      status: "missing";
    }
  | {
      slot: VerificationDocumentSlot;
      status: "inaccessible";
    }
  | {
      slot: VerificationDocumentSlot;
      status: "unsupported";
    }
  | {
      slot: VerificationDocumentSlot;
      status: "deleted_by_policy";
    };

/** Detalle normalizado para UI (solo lectura). */
export type VerificationDetail = {
  id: string;
  routeId: string;
  userId: string;
  maskedUserId: string;
  status: VerificationStatus | "unknown";
  displayName: string;
  email: string | null;
  maskedDni: string | null;
  dateOfBirth: Date | null;
  submittedAt: Date | null;
  createdAt: Date | null;
  privacyAccepted: boolean | null;
  privacyAcceptedAt: Date | null;
  termsAccepted: boolean | null;
  termsAcceptedAt: Date | null;
  reviewedAt: Date | null;
  reviewedBy: string | null;
  reviewNotes: string | null;
  documentsDeletedAt: Date | null;
  userMissing: boolean;
  documents: VerificationDocumentView[];
};
