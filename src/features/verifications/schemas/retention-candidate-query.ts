/**
 * Consulta paginada de candidatos a retención documental.
 * Filtra en Firestore por status + reviewed_at <= cutoff; pagina por cursor.
 * Sin dependencia de Storage ni de la lógica de borrado.
 */

import { RETENTION_REVIEWED_STATUSES } from "@/features/verifications/schemas/retention-eligibility";

/** Tamaño de página por defecto (documentos leídos por request Firestore). */
export const DEFAULT_RETENTION_PAGE_SIZE = 50;

/**
 * Tope de documentos leídos por ejecución (todas las páginas/status).
 * Evita corridas ilimitadas; hasMore indica que hace falta otra pasada.
 */
export const DEFAULT_RETENTION_MAX_DOCUMENTS_PER_RUN = 1000;

export type RetentionReviewedStatus = (typeof RETENTION_REVIEWED_STATUSES)[number];

export type RetentionCandidateDocument = {
  id: string;
  userId: string;
  data: Record<string, unknown>;
};

export type RetentionCandidatePage = {
  documents: RetentionCandidateDocument[];
  /** Cursor opaco (p. ej. QueryDocumentSnapshot) para startAfter; null si no hay más. */
  nextCursor: unknown | null;
};

/**
 * Puerto de lectura de candidatos. Permite mockear Firestore en tests.
 */
export type RetentionCandidateQueryPort = {
  fetchPage: (params: {
    status: RetentionReviewedStatus;
    cutoff: Date;
    pageSize: number;
    onlyUserId: string | null;
    cursor: unknown | null;
  }) => Promise<RetentionCandidatePage>;
};

export type IterateRetentionCandidatesResult = {
  evaluated: number;
  pagesFetched: number;
  hasMore: boolean;
};

/**
 * Normaliza pageSize (enteros ≥ 1, tope 200).
 */
export function resolveRetentionPageSize(
  value: unknown,
  fallback = DEFAULT_RETENTION_PAGE_SIZE,
): number {
  if (typeof value === "number" && Number.isInteger(value) && value >= 1) {
    return Math.min(value, 200);
  }

  return fallback;
}

/**
 * Normaliza maxDocumentsPerRun (enteros ≥ 1, tope 5000).
 */
export function resolveRetentionMaxDocumentsPerRun(
  value: unknown,
  fallback = DEFAULT_RETENTION_MAX_DOCUMENTS_PER_RUN,
): number {
  if (typeof value === "number" && Number.isInteger(value) && value >= 1) {
    return Math.min(value, 5000);
  }

  return fallback;
}

/**
 * Recorre approved y rejected con paginación por cursor (reviewed_at ASC).
 * Garantiza cobertura completa salvo tope maxDocumentsPerRun (entonces hasMore=true).
 */
export async function iterateRetentionCandidates(
  port: RetentionCandidateQueryPort,
  options: {
    cutoff: Date;
    pageSize: number;
    maxDocumentsPerRun: number;
    onlyUserId: string | null;
    statuses?: readonly RetentionReviewedStatus[];
  },
  onDocument: (document: RetentionCandidateDocument) => Promise<void> | void,
): Promise<IterateRetentionCandidatesResult> {
  const statuses = options.statuses ?? RETENTION_REVIEWED_STATUSES;
  const pageSize = resolveRetentionPageSize(options.pageSize);
  const maxDocumentsPerRun = resolveRetentionMaxDocumentsPerRun(options.maxDocumentsPerRun);

  let evaluated = 0;
  let pagesFetched = 0;

  for (let statusIndex = 0; statusIndex < statuses.length; statusIndex += 1) {
    const status = statuses[statusIndex]!;
    let cursor: unknown | null = null;

    for (;;) {
      if (evaluated >= maxDocumentsPerRun) {
        return { evaluated, pagesFetched, hasMore: true };
      }

      const remainingBudget = maxDocumentsPerRun - evaluated;
      const requestSize = Math.min(pageSize, remainingBudget);
      const page = await port.fetchPage({
        status,
        cutoff: options.cutoff,
        pageSize: requestSize,
        onlyUserId: options.onlyUserId,
        cursor,
      });
      pagesFetched += 1;

      for (let docIndex = 0; docIndex < page.documents.length; docIndex += 1) {
        const document = page.documents[docIndex]!;
        evaluated += 1;
        await onDocument(document);

        if (evaluated >= maxDocumentsPerRun) {
          const moreInPage = docIndex < page.documents.length - 1;
          const moreInStatus = page.nextCursor !== null;
          const moreStatuses = statusIndex < statuses.length - 1;
          return {
            evaluated,
            pagesFetched,
            hasMore: moreInPage || moreInStatus || moreStatuses,
          };
        }
      }

      if (page.nextCursor === null || page.documents.length === 0) {
        break;
      }

      cursor = page.nextCursor;
    }
  }

  return { evaluated, pagesFetched, hasMore: false };
}
