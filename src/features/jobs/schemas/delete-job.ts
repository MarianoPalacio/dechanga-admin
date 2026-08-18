/**
 * Reglas puras de eliminación administrativa de un job.
 * Soft-delete: is_deleted=true. No cambia jobs.status.
 */

import { z } from "zod";

import { isValidJobDocumentId } from "@/features/jobs/schemas/job-list-cursor";
import { parseJobBooleanFlag, parseJobProductStatus } from "@/features/jobs/schemas/normalize-job";
import { AdminSession } from "@/lib/auth/types";
import { AppError } from "@/lib/errors/app-error";

export const ADMINISTRATIVE_JOB_DELETE_FIELD_NAMES = {
  isDeleted: "is_deleted",
  deletedAt: "admin_deleted_at",
  deletedBy: "admin_deleted_by",
} as const;

export type AdministrativeJobDeleteDecision =
  | { outcome: "apply" }
  | { outcome: "already_deleted" }
  | { outcome: "forbidden"; code: "JOB_FINISHED" | "JOB_TAKEN" };

/**
 * Input del cliente: solo el id del job. Nunca uid ni flags.
 */
export const deleteJobInputSchema = z
  .object({
    jobId: z
      .string()
      .min(1, "El identificador es obligatorio.")
      .refine((value) => isValidJobDocumentId(value), {
        message: "Identificador de publicación inválido.",
      }),
  })
  .strict();

export type DeleteJobInput = z.infer<typeof deleteJobInputSchema>;

/**
 * La eliminación solo la puede disparar una sesión admin ya validada en servidor.
 */
export function authorizeJobDeleteSession(session: AdminSession | null): "ok" | "PERMISSION_DENIED" {
  if (!session || !session.isAdmin) {
    return "PERMISSION_DENIED";
  }

  return "ok";
}

/**
 * Evalúa si se puede marcar is_deleted sin romper un trabajo finalizado o tomado.
 */
export function evaluateAdministrativeJobDeletion(data: Record<string, unknown>): AdministrativeJobDeleteDecision {
  if (parseJobBooleanFlag(data.is_deleted, false)) {
    return { outcome: "already_deleted" };
  }

  const status = parseJobProductStatus(data.status);
  if (status === "finished") {
    return { outcome: "forbidden", code: "JOB_FINISHED" };
  }

  if (parseJobBooleanFlag(data.isTaken, false)) {
    return { outcome: "forbidden", code: "JOB_TAKEN" };
  }

  return { outcome: "apply" };
}

/**
 * Campos a escribir en la transacción (timestamp lo inyecta el servicio).
 */
export function buildAdministrativeDeleteFieldValues(adminUserId: string): {
  is_deleted: true;
  admin_deleted_by: string;
} {
  return {
    is_deleted: true,
    admin_deleted_by: adminUserId,
  };
}

/**
 * Identificador del admin desde la sesión (nunca del body HTTP).
 */
export function resolveAdminActorFromSession(session: AdminSession): string {
  if (typeof session.uid === "string" && session.uid.trim().length > 0) {
    return session.uid.trim();
  }

  if (session.mode === "mock" && session.email.trim().length > 0) {
    return `mock:${session.email.trim()}`;
  }

  throw new AppError("No se pudo identificar al administrador.", {
    code: "PERMISSION_DENIED",
    statusCode: 403,
  });
}

/**
 * Mensajes genéricos hacia la UI (sin detalles Firestore).
 */
export function getDeleteJobUserMessage(code: string): string {
  switch (code) {
    case "OK_DELETED":
    case "JOB_ALREADY_DELETED":
      return "La publicación quedó oculta en DeChanga.";
    case "JOB_FINISHED":
      return "No se puede eliminar una publicación finalizada.";
    case "JOB_TAKEN":
      return "No se puede eliminar una publicación con un trabajo en curso.";
    case "PERMISSION_DENIED":
      return "No tenés permisos para realizar esta acción.";
    case "INVALID_JOB_ID":
    case "JOB_NOT_FOUND":
      return "No se encontró la publicación.";
    default:
      return "No se pudo completar la acción. Intentá nuevamente.";
  }
}
