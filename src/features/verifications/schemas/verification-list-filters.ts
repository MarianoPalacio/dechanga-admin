/**
 * Filtros de listado histórico de verificaciones (Gate 3.4).
 * Validación Zod de query params; sin Firebase.
 */

import { z } from "zod";

import {
  VERIFICATION_STATUSES,
  VerificationListItem,
} from "@/features/verifications/types/verification";

export const VERIFICATION_LIST_STATUS_FILTERS = [...VERIFICATION_STATUSES, "all"] as const;
export type VerificationListStatusFilter = (typeof VERIFICATION_LIST_STATUS_FILTERS)[number];

export const VERIFICATION_LIST_QUERY_LIMIT = 50;
export const VERIFICATION_LIST_SEARCH_MAX_LENGTH = 100;
export const VERIFICATION_NOTES_SUMMARY_MAX_LENGTH = 80;

const dateStringSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "La fecha debe tener formato YYYY-MM-DD.")
  .refine((value) => {
    const date = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
  }, "La fecha no es válida.");

/**
 * Parsea searchParams crudos a filtros normalizados.
 * Valores inválidos caen a defaults seguros (no lanzan).
 */
export const verificationListFiltersSchema = z
  .object({
    status: z.enum(VERIFICATION_LIST_STATUS_FILTERS).default("pending_review"),
    q: z
      .string()
      .max(VERIFICATION_LIST_SEARCH_MAX_LENGTH)
      .optional()
      .transform((value) => (value ? value.trim().replace(/\s+/g, " ") : "")),
    dateFrom: z.union([dateStringSchema, z.literal("")]).optional().transform((value) => value || null),
    dateTo: z.union([dateStringSchema, z.literal("")]).optional().transform((value) => value || null),
  })
  .superRefine((value, context) => {
    if (value.dateFrom && value.dateTo && value.dateFrom > value.dateTo) {
      context.addIssue({
        code: "custom",
        path: ["dateFrom"],
        message: "La fecha desde no puede ser posterior a la fecha hasta.",
      });
    }
  });

export type VerificationListFilters = z.infer<typeof verificationListFiltersSchema>;

export type ParseVerificationListFiltersResult =
  | { status: "ok"; filters: VerificationListFilters }
  | { status: "invalid_dates"; filters: VerificationListFilters; message: string };

/**
 * Normaliza query params de Next (string | string[] | undefined).
 */
export function readSearchParam(
  value: string | string[] | undefined,
): string | undefined {
  if (Array.isArray(value)) {
    return value[0];
  }

  return value;
}

/**
 * Parsea filtros desde searchParams. Status inválido → pending_review.
 * Rango de fechas inválido: conserva status/q y marca error amigable.
 */
export function parseVerificationListFilters(input: {
  status?: string | string[];
  q?: string | string[];
  dateFrom?: string | string[];
  dateTo?: string | string[];
}): ParseVerificationListFiltersResult {
  const rawStatus = readSearchParam(input.status);
  const status =
    rawStatus &&
    (VERIFICATION_LIST_STATUS_FILTERS as readonly string[]).includes(rawStatus)
      ? (rawStatus as VerificationListStatusFilter)
      : "pending_review";

  const candidate = {
    status,
    q: readSearchParam(input.q) ?? "",
    dateFrom: readSearchParam(input.dateFrom) ?? "",
    dateTo: readSearchParam(input.dateTo) ?? "",
  };

  const parsed = verificationListFiltersSchema.safeParse(candidate);
  if (parsed.success) {
    return { status: "ok", filters: parsed.data };
  }

  const dateIssue = parsed.error.issues.find(
    (issue) => issue.path[0] === "dateFrom" || issue.path[0] === "dateTo",
  );

  const fallback = verificationListFiltersSchema.parse({
    status,
    q: candidate.q,
    dateFrom: "",
    dateTo: "",
  });

  return {
    status: "invalid_dates",
    filters: fallback,
    message: dateIssue?.message ?? "El rango de fechas no es válido.",
  };
}

/**
 * Construye querystring relativo para tabs/filtros (sin open redirect).
 */
export function buildVerificationsHref(filters: {
  status: VerificationListStatusFilter;
  q?: string;
  dateFrom?: string | null;
  dateTo?: string | null;
}): string {
  const params = new URLSearchParams();
  params.set("status", filters.status);

  const query = filters.q?.trim() ?? "";
  if (query.length > 0) {
    params.set("q", query);
  }

  if (filters.dateFrom) {
    params.set("dateFrom", filters.dateFrom);
  }

  if (filters.dateTo) {
    params.set("dateTo", filters.dateTo);
  }

  const serialized = params.toString();
  return serialized.length > 0 ? `/verifications?${serialized}` : "/verifications";
}

/**
 * Traduce status técnico a etiqueta UI.
 */
export function formatVerificationStatusLabel(
  status: (typeof VERIFICATION_STATUSES)[number] | "unknown",
): string {
  switch (status) {
    case "pending_review":
      return "Pendiente";
    case "approved":
      return "Aprobada";
    case "rejected":
      return "Rechazada";
    default:
      return "Desconocido";
  }
}

/**
 * Trunca observaciones para la tabla.
 */
export function truncateReviewNotesSummary(
  notes: string | null,
  maxLength = VERIFICATION_NOTES_SUMMARY_MAX_LENGTH,
): string {
  if (!notes || notes.trim().length === 0) {
    return "Sin observaciones";
  }

  const trimmed = notes.trim().replace(/\s+/g, " ");
  if (trimmed.length <= maxLength) {
    return trimmed;
  }

  return `${trimmed.slice(0, Math.max(maxLength - 1, 1))}…`;
}

/**
 * Normaliza texto de búsqueda (minúsculas, espacios).
 */
export function normalizeSearchQuery(value: string): string {
  return value.trim().replace(/\s+/g, " ").toLowerCase();
}

/**
 * Indica si una fecha cae dentro del rango inclusivo YYYY-MM-DD (UTC date parts).
 */
export function isDateWithinFilterRange(
  date: Date | null,
  dateFrom: string | null,
  dateTo: string | null,
): boolean {
  if (!dateFrom && !dateTo) {
    return true;
  }

  if (!date) {
    return false;
  }

  const isoDay = date.toISOString().slice(0, 10);

  if (dateFrom && isoDay < dateFrom) {
    return false;
  }

  if (dateTo && isoDay > dateTo) {
    return false;
  }

  return true;
}

/**
 * Ordena filas según el filtro de estado (en memoria).
 * Pendientes: más antiguas primero. Revisadas/todas: fecha visible descendente.
 */
export function sortVerificationListItems(
  items: VerificationListItem[],
  statusFilter: VerificationListStatusFilter,
): VerificationListItem[] {
  return [...items].sort((left, right) => {
    const leftTime = left.displayAt?.getTime() ?? 0;
    const rightTime = right.displayAt?.getTime() ?? 0;

    if (statusFilter === "pending_review") {
      if (leftTime === 0 && rightTime === 0) {
        return 0;
      }
      if (leftTime === 0) {
        return 1;
      }
      if (rightTime === 0) {
        return -1;
      }
      return leftTime - rightTime;
    }

    return rightTime - leftTime;
  });
}

/**
 * Filtra localmente por q sobre el lote cargado.
 */
export function filterVerificationListItemsByQuery(
  items: VerificationListItem[],
  query: string,
): VerificationListItem[] {
  const normalized = normalizeSearchQuery(query);
  if (normalized.length === 0) {
    return items;
  }

  return items.filter((item) => {
    const haystack = [item.displayName, item.email ?? "", item.userId, item.maskedUserId]
      .join(" ")
      .toLowerCase();

    return haystack.includes(normalized);
  });
}

/**
 * Filtra localmente por rango de fechas sobre la fecha visible de la fila.
 */
export function filterVerificationListItemsByDateRange(
  items: VerificationListItem[],
  dateFrom: string | null,
  dateTo: string | null,
): VerificationListItem[] {
  if (!dateFrom && !dateTo) {
    return items;
  }

  return items.filter((item) => isDateWithinFilterRange(item.displayAt, dateFrom, dateTo));
}
