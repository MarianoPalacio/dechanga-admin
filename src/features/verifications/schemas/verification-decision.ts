/**
 * Esquema Zod y helpers puros para decidir una verificación (aprobar/rechazar).
 * Sin Firebase: testeable en Node.
 */

import { z } from "zod";

import { decodeVerificationRouteId } from "@/features/verifications/lib/verification-route-id";
import {
  PENDING_VERIFICATION_STATUS,
  VerificationStatus,
} from "@/features/verifications/types/verification";
import { AdminSession } from "@/lib/auth/types";
import { AppError } from "@/lib/errors/app-error";

export const VERIFICATION_DECISIONS = ["approve", "reject"] as const;
export type VerificationDecision = (typeof VERIFICATION_DECISIONS)[number];

export const REVIEW_NOTES_MAX_LENGTH = 500;
export const REVIEW_NOTES_REJECT_MIN_LENGTH = 3;

/**
 * Quita etiquetas HTML simples y normaliza espacios; texto plano.
 */
export function sanitizeReviewNotes(raw: string): string {
  return raw
    .replace(/<[^>]*>/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Valida el identificador opaco de ruta.
 */
function routeIdSchema() {
  return z
    .string()
    .min(1, "El identificador es obligatorio.")
    .max(512, "El identificador es demasiado largo.")
    .refine((value) => decodeVerificationRouteId(value) !== null, {
      message: "Identificador de verificación inválido.",
    });
}

/**
 * Input de decisión enviado por el cliente (solo routeId + decision + notes).
 */
export const verificationDecisionInputSchema = z
  .object({
    routeId: routeIdSchema(),
    decision: z.enum(VERIFICATION_DECISIONS, {
      error: "La decisión no es válida.",
    }),
    notes: z.string().max(REVIEW_NOTES_MAX_LENGTH, "Las notas superan el máximo permitido."),
  })
  .strict()
  .superRefine((value, context) => {
    const notes = sanitizeReviewNotes(value.notes);

    if (notes.length > REVIEW_NOTES_MAX_LENGTH) {
      context.addIssue({
        code: "custom",
        path: ["notes"],
        message: "Las notas superan el máximo permitido.",
      });
      return;
    }

    if (value.decision === "reject" && notes.length < REVIEW_NOTES_REJECT_MIN_LENGTH) {
      context.addIssue({
        code: "custom",
        path: ["notes"],
        message: "El motivo de rechazo es obligatorio.",
      });
    }
  })
  .transform((value) => ({
    routeId: value.routeId,
    decision: value.decision,
    notes: sanitizeReviewNotes(value.notes),
  }));

export type VerificationDecisionInput = z.infer<typeof verificationDecisionInputSchema>;

/**
 * Mapea la decisión al status final de identity_verifications.
 */
export function mapDecisionToVerificationStatus(
  decision: VerificationDecision,
): Exclude<VerificationStatus, "pending_review"> {
  return decision === "approve" ? "approved" : "rejected";
}

/**
 * Mapea la decisión al valor de users.verified.
 */
export function mapDecisionToUserVerified(decision: VerificationDecision): boolean {
  return decision === "approve";
}

/**
 * Indica si el status actual admite una decisión.
 */
export function canDecideVerificationStatus(status: unknown): status is "pending_review" {
  return status === PENDING_VERIFICATION_STATUS;
}

/**
 * Valida coincidencia de uid del documento con el uid de la ruta.
 */
export function assertVerificationUidMatches(
  documentUid: unknown,
  routeUserId: string,
): { ok: true } | { ok: false; code: "VERIFICATION_UID_MISMATCH" } {
  if (typeof documentUid !== "string" || documentUid.trim().length === 0) {
    return { ok: true };
  }

  if (documentUid.trim() !== routeUserId) {
    return { ok: false, code: "VERIFICATION_UID_MISMATCH" };
  }

  return { ok: true };
}

/**
 * Mensaje UI genérico según código de dominio.
 */
export function getVerificationDecisionUserMessage(
  code: string,
  decision?: VerificationDecision,
): string {
  switch (code) {
    case "OK_APPROVE":
      return "La verificación fue aprobada correctamente.";
    case "OK_REJECT":
      return "La verificación fue rechazada correctamente.";
    case "VERIFICATION_ALREADY_REVIEWED":
      return "Esta verificación ya fue revisada.";
    case "NOTES_REQUIRED":
      return "Ingresá un motivo de rechazo.";
    case "INVALID_ROUTE_ID":
    case "VERIFICATION_NOT_FOUND":
    case "USER_NOT_FOUND":
    case "VERIFICATION_UID_MISMATCH":
    case "INVALID_DECISION":
      return "No se pudo completar la acción. Intentá nuevamente.";
    case "PERMISSION_DENIED":
      return "No tenés permisos para realizar esta acción.";
    default:
      if (decision === "approve") {
        return "No se pudo completar la acción. Intentá nuevamente.";
      }
      return "No se pudo completar la acción. Intentá nuevamente.";
  }
}

/**
 * Identificador estable del admin revisor (desde sesión, nunca del cliente).
 */
export function resolveReviewedByFromSession(session: AdminSession): string {
  if (typeof session.uid === "string" && session.uid.trim().length > 0) {
    return session.uid.trim();
  }

  if (session.mode === "mock" && session.email.trim().length > 0) {
    return `mock:${session.email.trim()}`;
  }

  throw new AppError("No se pudo identificar al administrador revisor.", {
    code: "PERMISSION_DENIED",
    statusCode: 403,
  });
}

/**
 * Código de éxito según decisión.
 */
export function successCodeForDecision(decision: VerificationDecision): "OK_APPROVE" | "OK_REJECT" {
  return decision === "approve" ? "OK_APPROVE" : "OK_REJECT";
}
