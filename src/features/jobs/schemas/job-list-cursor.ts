/**
 * Cursor opaco del listado de jobs (último document id de la página).
 * Permite startAfter sobre el snapshot, usando el índice created_at DESC.
 */

const JOB_DOCUMENT_ID_PATTERN = /^[A-Za-z0-9_-]{8,128}$/;

/** Tamaño de página del listado administrativo. */
export const JOB_LIST_PAGE_SIZE = 50;

/**
 * Valida el id de documento jobs (también usado como cursor).
 */
export function isValidJobDocumentId(value: unknown): value is string {
  return typeof value === "string" && JOB_DOCUMENT_ID_PATTERN.test(value);
}

/**
 * Lee el cursor desde searchParams de Next.js.
 */
export function parseJobListCursor(raw: string | string[] | undefined): string | null {
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (!value || !isValidJobDocumentId(value)) {
    return null;
  }

  return value;
}

export type JobListPageSlice<T extends { id: string }> = {
  items: T[];
  hasMore: boolean;
  nextCursor: string | null;
};

/**
 * Corta una página extraída con limit(pageSize + 1).
 * El nextCursor es el id del último ítem visible.
 */
export function sliceJobListPage<T extends { id: string }>(
  fetchedItems: T[],
  pageSize = JOB_LIST_PAGE_SIZE,
): JobListPageSlice<T> {
  const safePageSize = Number.isInteger(pageSize) && pageSize >= 1 ? Math.min(pageSize, 200) : JOB_LIST_PAGE_SIZE;
  const hasMore = fetchedItems.length > safePageSize;
  const items = fetchedItems.slice(0, safePageSize);
  const lastItem = items[items.length - 1];

  return {
    items,
    hasMore,
    nextCursor: hasMore && lastItem ? lastItem.id : null,
  };
}

/**
 * Arma el href de la página siguiente (o null si no hay más).
 */
export function buildJobsNextPageHref(nextCursor: string | null): string | null {
  if (!nextCursor || !isValidJobDocumentId(nextCursor)) {
    return null;
  }

  return `/jobs?cursor=${encodeURIComponent(nextCursor)}`;
}
