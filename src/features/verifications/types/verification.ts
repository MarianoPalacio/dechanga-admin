/**
 * Tipos del dominio de verificaciones de identidad (vista administrativa).
 * Basados en la estructura documentada de FlutterFlow / ARCHITECTURE.md.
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

/** Fila normalizada para la UI (sin DNI, paths ni datos sensibles). */
export type PendingVerificationListItem = {
  id: string;
  userId: string;
  status: VerificationStatus;
  /** Instantánea de envío/aceptación más confiable disponible, o null. */
  submittedAt: Date | null;
  displayName: string;
  email: string | null;
};
