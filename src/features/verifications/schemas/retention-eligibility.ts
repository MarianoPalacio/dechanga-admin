/**
 * Elegibilidad de retención/borrado de documentación sensible (Gate 3.5).
 * Sin Firebase: testeable en Node.
 */

import { hasSensitiveStorageReferences } from "@/features/verifications/schemas/sensitive-storage-fields";
import { toSafeDate } from "@/features/verifications/schemas/normalize-verification";

/** Antigüedad mínima por defecto desde reviewed_at (días UTC). */
export const DEFAULT_RETENTION_OLDER_THAN_DAYS = 3;

export const RETENTION_REVIEWED_STATUSES = ["approved", "rejected"] as const;

export type RetentionEligibilityReason =
  | "eligible"
  | "pending_or_unknown_status"
  | "missing_reviewed_at"
  | "too_recent"
  | "already_deleted"
  | "no_sensitive_refs";

/**
 * Calcula el cutoff UTC (ahora − N días).
 */
export function computeRetentionCutoffUtc(
  now: Date,
  olderThanDays: number,
): Date {
  const safeDays = Math.floor(olderThanDays);
  const cutoff = new Date(now.getTime());
  cutoff.setUTCDate(cutoff.getUTCDate() - safeDays);
  return cutoff;
}

/**
 * Valida olderThanDays (enteros ≥ 1).
 */
export function parseOlderThanDays(value: unknown, fallback = DEFAULT_RETENTION_OLDER_THAN_DAYS): number {
  if (typeof value === "number" && Number.isInteger(value) && value >= 1) {
    return value;
  }

  if (typeof value === "string" && /^\d+$/.test(value)) {
    const parsed = Number.parseInt(value, 10);
    if (parsed >= 1) {
      return parsed;
    }
  }

  return fallback;
}

/**
 * Evalúa si un documento de verificación puede entrar al borrado de Storage.
 */
export function evaluateRetentionEligibility(
  data: Record<string, unknown>,
  cutoff: Date,
): RetentionEligibilityReason {
  const status = data.status;
  if (status !== "approved" && status !== "rejected") {
    return "pending_or_unknown_status";
  }

  if (data.documents_deleted_at !== null && data.documents_deleted_at !== undefined) {
    return "already_deleted";
  }

  const reviewedAt = toSafeDate(data.reviewed_at);
  if (!reviewedAt) {
    return "missing_reviewed_at";
  }

  if (reviewedAt.getTime() > cutoff.getTime()) {
    return "too_recent";
  }

  if (!hasSensitiveStorageReferences(data)) {
    return "no_sensitive_refs";
  }

  return "eligible";
}

/**
 * Indica elegibilidad booleana.
 */
export function isRetentionEligible(
  data: Record<string, unknown>,
  cutoff: Date,
): boolean {
  return evaluateRetentionEligibility(data, cutoff) === "eligible";
}
