/**
 * Pantalla de historial/consulta de verificaciones (Gate 3.4).
 */

import { LogoutButton } from "@/features/auth/components/LogoutButton";
import { VerificationFilters } from "@/features/verifications/components/VerificationFilters";
import { VerificationStatusTabs } from "@/features/verifications/components/VerificationStatusTabs";
import { VerificationTable } from "@/features/verifications/components/VerificationTable";
import {
  parseVerificationListFilters,
  VerificationListStatusFilter,
  VERIFICATION_LIST_QUERY_LIMIT,
} from "@/features/verifications/schemas/verification-list-filters";
import { listVerifications } from "@/features/verifications/services/list-verifications";
import { getAdminSession } from "@/lib/auth/session";

type VerificationsHistoryListProps = {
  searchParams: {
    status?: string | string[];
    q?: string | string[];
    dateFrom?: string | string[];
    dateTo?: string | string[];
  };
};

/**
 * Mensaje vacío según pestaña.
 */
function emptyMessageForStatus(status: VerificationListStatusFilter): string {
  switch (status) {
    case "pending_review":
      return "No hay verificaciones pendientes.";
    case "approved":
      return "No hay verificaciones aprobadas para los filtros seleccionados.";
    case "rejected":
      return "No hay verificaciones rechazadas para los filtros seleccionados.";
    case "all":
      return "No se encontraron verificaciones.";
  }
}

/**
 * Listado con filtros por estado, búsqueda local y fechas.
 */
export async function VerificationsHistoryList({ searchParams }: VerificationsHistoryListProps) {
  const session = await getAdminSession();
  if (!session) {
    return null;
  }

  const parsed = parseVerificationListFilters(searchParams);
  const filters = parsed.filters;
  const result = await listVerifications(filters);

  return (
    <section className="mx-auto flex w-full max-w-5xl flex-col gap-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex flex-col gap-2">
          <h1 className="text-2xl font-semibold text-slate-900">Verificaciones de identidad</h1>
          <p className="text-sm text-slate-600">
            Consultá pendientes, aprobadas y rechazadas. Se muestran hasta{" "}
            {VERIFICATION_LIST_QUERY_LIMIT} resultados por consulta.
          </p>
        </div>
        <LogoutButton mode={session.mode} />
      </div>

      <VerificationStatusTabs
        currentStatus={filters.status}
        q={filters.q}
        dateFrom={filters.dateFrom}
        dateTo={filters.dateTo}
      />

      <VerificationFilters
        status={filters.status}
        q={filters.q}
        dateFrom={filters.dateFrom}
        dateTo={filters.dateTo}
      />

      {parsed.status === "invalid_dates" ? (
        <p
          role="alert"
          className="rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950"
        >
          {parsed.message}
        </p>
      ) : null}

      {result.status === "ok" &&
      (result.searchAppliedLocally || result.dateFilterAppliedLocally) ? (
        <p className="text-xs text-slate-500">
          Filtros locales activos sobre {result.fetchedCount} documento
          {result.fetchedCount === 1 ? "" : "s"} del lote (límite {result.limit}).
        </p>
      ) : null}

      {result.status === "error" ? (
        <div
          role="alert"
          className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900"
        >
          No se pudieron cargar las verificaciones. Intentá nuevamente.
        </div>
      ) : null}

      {result.status === "ok" && result.items.length === 0 ? (
        <p className="rounded-md border border-slate-200 bg-white px-4 py-6 text-center text-slate-600">
          {emptyMessageForStatus(filters.status)}
        </p>
      ) : null}

      {result.status === "ok" && result.items.length > 0 ? (
        <VerificationTable items={result.items} />
      ) : null}
    </section>
  );
}
