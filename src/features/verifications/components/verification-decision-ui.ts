/**
 * Helpers de UI para el flujo de decisión (sin Firestore ni Server Actions).
 * Validación previa de notas y mensajes de error de interfaz.
 */

import type { VerificationDecision } from "@/features/verifications/schemas/verification-decision";
import {
  REVIEW_NOTES_MAX_LENGTH,
  REVIEW_NOTES_REJECT_MIN_LENGTH,
  sanitizeReviewNotes,
} from "@/features/verifications/schemas/verification-decision";

/**
 * Valida notas en cliente antes de llamar a la Server Action.
 * Devuelve mensaje de error o null si es válido.
 */
export function validateDecisionNotesForUi(
  decision: VerificationDecision,
  notes: string,
): string | null {
  const sanitized = sanitizeReviewNotes(notes);

  if (sanitized.length > REVIEW_NOTES_MAX_LENGTH) {
    return "Las notas superan el máximo permitido.";
  }

  if (decision === "reject" && sanitized.length < REVIEW_NOTES_REJECT_MIN_LENGTH) {
    return "Ingresá un motivo de rechazo de al menos 3 caracteres.";
  }

  return null;
}

/**
 * Indica si el botón de confirmar del modal puede habilitarse.
 */
export function canSubmitDecisionDialog(params: {
  confirmed: boolean;
  decision: VerificationDecision;
  notes: string;
  isPending: boolean;
}): boolean {
  if (params.isPending || !params.confirmed) {
    return false;
  }

  return validateDecisionNotesForUi(params.decision, params.notes) === null;
}

/**
 * Mensaje de error visible en el modal (sin detalles internos).
 */
export function mapDecisionActionErrorForUi(code: string, fallbackMessage: string): string {
  if (code === "VERIFICATION_ALREADY_REVIEWED") {
    return "Esta verificación ya fue revisada. Actualizá la página para consultar su estado actual.";
  }

  if (code === "NOTES_REQUIRED") {
    return "Ingresá un motivo de rechazo.";
  }

  if (fallbackMessage.trim().length > 0) {
    return fallbackMessage;
  }

  return "No se pudo completar la acción. Intentá nuevamente.";
}

/**
 * Contador de caracteres para el textarea (antes del sanitize completo, sobre el valor visible).
 */
export function countDecisionNotesCharacters(notes: string): number {
  return notes.length;
}
