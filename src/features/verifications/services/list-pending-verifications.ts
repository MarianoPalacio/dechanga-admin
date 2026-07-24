/**
 * Compatibilidad Gate 3.1: listado pending vía el servicio unificado Gate 3.4.
 */

import "server-only";

import { listVerifications } from "@/features/verifications/services/list-verifications";
import { PendingVerificationListItem } from "@/features/verifications/types/verification";
import { VERIFICATION_LIST_QUERY_LIMIT } from "@/features/verifications/schemas/verification-list-filters";

export const PENDING_VERIFICATIONS_QUERY_LIMIT = VERIFICATION_LIST_QUERY_LIMIT;

export type ListPendingVerificationsResult =
  | { status: "ok"; items: PendingVerificationListItem[] }
  | { status: "error"; code: string };

/**
 * Lista solo verificaciones pending_review (wrapper del historial).
 */
export async function listPendingVerifications(): Promise<ListPendingVerificationsResult> {
  const result = await listVerifications({
    status: "pending_review",
    q: "",
    dateFrom: null,
    dateTo: null,
  });

  if (result.status === "error") {
    return result;
  }

  return {
    status: "ok",
    items: result.items.map((item) => ({
      id: item.id,
      routeId: item.routeId,
      userId: item.userId,
      status: item.status,
      submittedAt: item.submittedAt,
      displayName: item.displayName,
      email: item.email,
    })),
  };
}
