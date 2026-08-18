/**
 * Pantalla de listado de publicaciones con paginación por cursor.
 */

import Link from "next/link";

import { LogoutButton } from "@/features/auth/components/LogoutButton";
import { JobsTable } from "@/features/jobs/components/JobsTable";
import { buildJobsNextPageHref, parseJobListCursor } from "@/features/jobs/schemas/job-list-cursor";
import { listJobs } from "@/features/jobs/services/list-jobs";
import { getAdminSession } from "@/lib/auth/session";

type JobsListViewProps = {
  searchParams: {
    cursor?: string | string[];
  };
};

/**
 * Carga una página de jobs y renderiza tabla/cards.
 */
export async function JobsListView({ searchParams }: JobsListViewProps) {
  const session = await getAdminSession();
  if (!session) {
    return null;
  }

  const cursor = parseJobListCursor(searchParams.cursor);
  const result = await listJobs(cursor);

  if (result.status === "error") {
    return (
      <section className="flex flex-col gap-4">
        <h1 className="text-2xl font-semibold text-slate-900">Publicaciones</h1>
        <p
          role="alert"
          className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900"
        >
          No se pudieron cargar las publicaciones. Intentá nuevamente.
        </p>
      </section>
    );
  }

  const nextHref = buildJobsNextPageHref(result.nextCursor);

  return (
    <section className="flex flex-col gap-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex flex-col gap-2">
          <h1 className="text-2xl font-semibold text-slate-900">Publicaciones</h1>
          <p className="text-sm text-slate-600">
            Trabajos publicados por usuarios. Hasta {result.pageSize} por página, de más
            recientes a más antiguas.
          </p>
        </div>
        <LogoutButton mode={session.mode} />
      </div>

      {result.items.length === 0 ? (
        <p className="rounded-md border border-slate-200 bg-white px-4 py-6 text-sm text-slate-600">
          {cursor
            ? "No hay más publicaciones en esta página."
            : "No hay publicaciones para mostrar."}
        </p>
      ) : (
        <JobsTable items={result.items} />
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        {cursor ? (
          <Link
            href="/jobs"
            className="text-sm font-medium text-slate-700 underline-offset-2 hover:underline"
          >
            Volver al inicio
          </Link>
        ) : (
          <span />
        )}
        {nextHref ? (
          <Link
            href={nextHref}
            className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50"
          >
            Siguiente página
          </Link>
        ) : null}
      </div>
    </section>
  );
}
