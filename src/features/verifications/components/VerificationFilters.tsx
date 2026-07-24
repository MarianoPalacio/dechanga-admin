/**
 * Formulario GET de búsqueda y fechas del historial.
 */

import Link from "next/link";

import {
  buildVerificationsHref,
  VerificationListStatusFilter,
} from "@/features/verifications/schemas/verification-list-filters";

type VerificationFiltersProps = {
  status: VerificationListStatusFilter;
  q: string;
  dateFrom: string | null;
  dateTo: string | null;
};

/**
 * Filtros adicionales (q + fechas). Mantienen el status actual vía hidden input.
 */
export function VerificationFilters({ status, q, dateFrom, dateTo }: VerificationFiltersProps) {
  const clearHref = buildVerificationsHref({ status });

  return (
    <form
      method="get"
      action="/verifications"
      className="flex flex-col gap-3 rounded-md border border-slate-200 bg-white p-4"
    >
      <input type="hidden" name="status" value={status} />

      <div className="grid gap-3 md:grid-cols-3">
        <div className="flex flex-col gap-1 md:col-span-1">
          <label htmlFor="verification-search-q" className="text-sm font-medium text-slate-800">
            Buscar
          </label>
          <input
            id="verification-search-q"
            name="q"
            type="search"
            defaultValue={q}
            maxLength={100}
            placeholder="Nombre, email o UID"
            className="rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 shadow-sm focus:border-slate-500 focus:outline-none focus:ring-2 focus:ring-slate-200"
          />
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="verification-date-from" className="text-sm font-medium text-slate-800">
            Desde
          </label>
          <input
            id="verification-date-from"
            name="dateFrom"
            type="date"
            defaultValue={dateFrom ?? ""}
            className="rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 shadow-sm focus:border-slate-500 focus:outline-none focus:ring-2 focus:ring-slate-200"
          />
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="verification-date-to" className="text-sm font-medium text-slate-800">
            Hasta
          </label>
          <input
            id="verification-date-to"
            name="dateTo"
            type="date"
            defaultValue={dateTo ?? ""}
            className="rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 shadow-sm focus:border-slate-500 focus:outline-none focus:ring-2 focus:ring-slate-200"
          />
        </div>
      </div>

      <p className="text-xs text-slate-500">
        La búsqueda y las fechas se aplican sobre los resultados ya cargados (máximo del lote), no
        sobre toda la base.
      </p>

      <div className="flex flex-wrap gap-2">
        <button
          type="submit"
          className="rounded-md bg-slate-900 px-3 py-2 text-sm font-medium text-white hover:bg-slate-800"
        >
          Buscar
        </button>
        <Link
          href={clearHref}
          className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50"
        >
          Limpiar filtros
        </Link>
      </div>
    </form>
  );
}
