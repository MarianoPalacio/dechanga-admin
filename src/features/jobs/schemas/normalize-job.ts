/**
 * Normalización defensiva de documentos jobs y users para el panel.
 * No expone DNI, identity_verifications ni tokens.
 */

import { buildUserDisplayName, toSafeDate } from "@/features/verifications/schemas/normalize-verification";
import { JOB_PRODUCT_STATUSES, JobDetail, JobListItem, JobProductStatus } from "@/features/jobs/types/job";

/**
 * Interpreta jobs.status sin inventar valores móviles.
 */
export function parseJobProductStatus(value: unknown): JobProductStatus | "unknown" {
  if (typeof value !== "string") {
    return "unknown";
  }

  return (JOB_PRODUCT_STATUSES as readonly string[]).includes(value)
    ? (value as JobProductStatus)
    : "unknown";
}

/**
 * Lee un booleano; ausente o inválido → fallback.
 */
export function parseJobBooleanFlag(value: unknown, fallback: boolean): boolean {
  if (typeof value === "boolean") {
    return value;
  }

  return fallback;
}

/**
 * UID del propietario (created_by auditado; contractor_id como respaldo).
 */
export function resolveJobOwnerUserId(data: Record<string, unknown>): string | null {
  if (typeof data.created_by === "string" && data.created_by.trim().length > 0) {
    return data.created_by.trim();
  }

  if (typeof data.contractor_id === "string" && data.contractor_id.trim().length > 0) {
    return data.contractor_id.trim();
  }

  return null;
}

/**
 * Título visible o marcador si falta.
 */
export function resolveJobTitle(value: unknown): string {
  if (typeof value === "string" && value.trim().length > 0) {
    return value.trim();
  }

  return "Sin título";
}

/**
 * Descripción plana; vacía si no hay texto.
 */
export function resolveJobDescription(value: unknown): string {
  if (typeof value === "string") {
    return value.trim();
  }

  return "";
}

/**
 * Categorías como nombres (el campo real es array de strings).
 */
export function resolveJobCategories(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value
    .filter((item): item is string => typeof item === "string" && item.trim().length > 0)
    .map((item) => item.trim());
}

/**
 * Presupuesto numérico finito, o null.
 */
export function resolveJobBudgetAmount(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }

  return null;
}

/**
 * URL https de foto de publicación; rechaza esquemas peligrosos.
 */
export function parseJobPhotoUrl(value: unknown): string | null {
  if (typeof value !== "string") {
    return null;
  }

  const trimmed = value.trim();
  if (!trimmed.startsWith("https://") || trimmed.includes(" ") || trimmed.includes("\n")) {
    return null;
  }

  try {
    const url = new URL(trimmed);
    if (url.protocol !== "https:") {
      return null;
    }

    return url.toString();
  } catch {
    return null;
  }
}

/**
 * Barrio + ciudad/nombre (formated_address). Sin dirección completa.
 */
export function summarizeJobLocation(data: Record<string, unknown>): string | null {
  const parts: string[] = [];

  if (typeof data.job_neighborhood === "string" && data.job_neighborhood.trim().length > 0) {
    parts.push(data.job_neighborhood.trim());
  }

  const formatted = data.formated_address;
  if (formatted && typeof formatted === "object") {
    const record = formatted as Record<string, unknown>;
    for (const key of ["city", "name"] as const) {
      const piece = record[key];
      if (typeof piece === "string" && piece.trim().length > 0 && !parts.includes(piece.trim())) {
        parts.push(piece.trim());
      }
    }
  }

  return parts.length > 0 ? parts.join(" · ") : null;
}

/**
 * Email del usuario si parece usable para mailto (no vacío).
 */
export function resolveOwnerEmail(userData: Record<string, unknown> | null): string | null {
  if (!userData || typeof userData.email !== "string") {
    return null;
  }

  const trimmed = userData.email.trim();
  return trimmed.length > 0 ? trimmed : null;
}

/**
 * Nombre del propietario: users, luego contractor_name del job.
 */
export function resolveJobOwnerDisplayName(
  userData: Record<string, unknown> | null,
  jobData: Record<string, unknown>,
  ownerUserId: string | null,
): string {
  const fromUser = userData
    ? buildUserDisplayName({
        firstName: userData.first_name ?? userData.firstName,
        lastName: userData.last_name ?? userData.lastName,
        displayName: userData.display_name ?? userData.displayName,
        name: userData.name,
        email: userData.email,
        userId: ownerUserId ?? "unknown",
      })
    : "";

  if (userData && fromUser && fromUser !== (ownerUserId ?? "unknown")) {
    return fromUser;
  }

  if (typeof jobData.contractor_name === "string" && jobData.contractor_name.trim().length > 0) {
    return jobData.contractor_name.trim();
  }

  if (fromUser) {
    return fromUser;
  }

  return "Propietario no disponible";
}

type RawJobInput = {
  id: string;
  data: Record<string, unknown>;
};

type RawUserInput = {
  data: Record<string, unknown> | null;
};

/**
 * Normaliza una fila de listado. Omite documentos sin id.
 */
export function normalizeJobListItem(job: RawJobInput, user: RawUserInput): JobListItem | null {
  if (job.id.trim().length === 0) {
    return null;
  }

  const ownerUserId = resolveJobOwnerUserId(job.data);

  return {
    id: job.id,
    title: resolveJobTitle(job.data.title),
    createdAt: toSafeDate(job.data.created_at),
    status: parseJobProductStatus(job.data.status),
    isDeleted: parseJobBooleanFlag(job.data.is_deleted, false),
    ownerUserId,
    ownerDisplayName: resolveJobOwnerDisplayName(user.data, job.data, ownerUserId),
    ownerMissing: ownerUserId !== null && user.data === null,
  };
}

/**
 * Normaliza el detalle de moderación.
 */
export function normalizeJobDetail(job: RawJobInput, user: RawUserInput): JobDetail | null {
  const listItem = normalizeJobListItem(job, user);
  if (!listItem) {
    return null;
  }

  const isTaken = parseJobBooleanFlag(job.data.isTaken, false);
  const status = listItem.status;
  const canDeleteAdministratively =
    !listItem.isDeleted && status !== "finished" && !isTaken;

  return {
    id: listItem.id,
    title: listItem.title,
    description: resolveJobDescription(job.data.description),
    categories: resolveJobCategories(job.data.category),
    createdAt: listItem.createdAt,
    budgetAmount: resolveJobBudgetAmount(job.data.budget),
    locationSummary: summarizeJobLocation(job.data),
    photoUrl: parseJobPhotoUrl(job.data.job_photo),
    status,
    isDeleted: listItem.isDeleted,
    isTaken,
    ownerUserId: listItem.ownerUserId,
    ownerDisplayName: listItem.ownerDisplayName,
    ownerEmail: resolveOwnerEmail(user.data),
    ownerMissing: listItem.ownerMissing,
    canDeleteAdministratively,
  };
}

/**
 * Etiqueta de status de producto para UI.
 */
export function formatJobProductStatusLabel(status: JobProductStatus | "unknown"): string {
  switch (status) {
    case "pending":
      return "Pendiente";
    case "rejected":
      return "Rechazada";
    case "finished":
      return "Finalizada";
    default:
      return "Desconocido";
  }
}

/**
 * Etiqueta de visibilidad por is_deleted.
 */
export function formatJobDeletionLabel(isDeleted: boolean): string {
  return isDeleted ? "Eliminada" : "Visible";
}

/**
 * Formatea presupuesto en pesos argentinos, o raya.
 */
export function formatJobBudgetAmount(amount: number | null): string {
  if (amount === null) {
    return "—";
  }

  return new Intl.NumberFormat("es-AR", {
    style: "currency",
    currency: "ARS",
    maximumFractionDigits: 0,
  }).format(amount);
}
