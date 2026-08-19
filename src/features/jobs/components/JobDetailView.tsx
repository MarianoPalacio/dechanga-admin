/**
 * Vista de detalle de una publicación para moderación administrativa.
 */

import Link from "next/link";

import { LogoutButton } from "@/features/auth/components/LogoutButton";
import { JobDeletePanel } from "@/features/jobs/components/JobDeletePanel";
import { buildJobOwnerMailtoHref, isUsableJobOwnerEmail } from "@/features/jobs/schemas/job-mailto";
import {
  formatJobBudgetAmount,
  formatJobDeletionLabel,
  formatJobProductStatusLabel,
} from "@/features/jobs/schemas/normalize-job";
import { JobDetail } from "@/features/jobs/types/job";
import { AuthMode } from "@/lib/auth/types";
import { formatDateTimeInArgentina } from "@/features/verifications/schemas/normalize-verification";

type JobDetailViewProps = {
  detail: JobDetail;
  mode: AuthMode;
};

/**
 * Formatea fecha o raya.
 */
function formatOptionalDate(date: Date | null): string {
  return date ? formatDateTimeInArgentina(date) : "—";
}

/**
 * Detalle + contacto mailto + eliminación si corresponde.
 */
export function JobDetailView({ detail, mode }: JobDetailViewProps) {
  const mailtoHref = buildJobOwnerMailtoHref(detail.ownerEmail);
  const hasUsableEmail = isUsableJobOwnerEmail(detail.ownerEmail);

  return (
    <article className="flex flex-col gap-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex flex-col gap-2">
          <p className="text-sm">
            <Link href="/jobs" className="font-medium text-slate-700 underline-offset-2 hover:underline">
              ← Publicaciones
            </Link>
          </p>
          <h1 className="text-2xl font-semibold text-slate-900">{detail.title}</h1>
        </div>
        <LogoutButton mode={mode} />
      </div>

      {detail.isDeleted ? (
        <p
          role="status"
          className="rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-950"
        >
          Publicación eliminada
        </p>
      ) : null}

      <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <dt className="text-xs uppercase tracking-wide text-slate-500">Estado</dt>
          <dd className="mt-1 text-sm font-medium text-slate-900">
            {formatJobProductStatusLabel(detail.status)}
          </dd>
        </div>
        <div>
          <dt className="text-xs uppercase tracking-wide text-slate-500">Eliminación</dt>
          <dd className="mt-1 text-sm font-medium text-slate-900">
            {formatJobDeletionLabel(detail.isDeleted)}
          </dd>
        </div>
        <div>
          <dt className="text-xs uppercase tracking-wide text-slate-500">Fecha</dt>
          <dd className="mt-1 text-sm text-slate-900">{formatOptionalDate(detail.createdAt)}</dd>
        </div>
        <div>
          <dt className="text-xs uppercase tracking-wide text-slate-500">Presupuesto</dt>
          <dd className="mt-1 text-sm text-slate-900">{formatJobBudgetAmount(detail.budgetAmount)}</dd>
        </div>
        <div>
          <dt className="text-xs uppercase tracking-wide text-slate-500">Categoría</dt>
          <dd className="mt-1 text-sm text-slate-900">
            {detail.categories.length > 0 ? detail.categories.join(", ") : "—"}
          </dd>
        </div>
        <div>
          <dt className="text-xs uppercase tracking-wide text-slate-500">Ubicación</dt>
          <dd className="mt-1 text-sm text-slate-900">{detail.locationSummary ?? "—"}</dd>
        </div>
      </dl>

      <section className="flex flex-col gap-2">
        <h2 className="text-lg font-semibold text-slate-900">Descripción</h2>
        <p className="whitespace-pre-wrap text-sm text-slate-800">
          {detail.description.length > 0 ? detail.description : "—"}
        </p>
      </section>

      {detail.photoUrl ? (
        <figure className="flex flex-col gap-2">
          <figcaption className="text-lg font-semibold text-slate-900">Foto</figcaption>
          {/* URL https ya usada por la app; next/image exigiría remotePatterns abiertos. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={detail.photoUrl}
            alt={`Foto de la publicación ${detail.title}`}
            className="max-h-96 w-full rounded-md border border-slate-200 bg-slate-100 object-contain"
          />
        </figure>
      ) : null}

      <section className="flex flex-col gap-3 rounded-md border border-slate-200 bg-white p-4">
        <h2 className="text-lg font-semibold text-slate-900">Propietario</h2>
        <p className="text-sm text-slate-800">{detail.ownerDisplayName}</p>
        {detail.ownerMissing ? (
          <p className="text-sm text-slate-500">El usuario no existe o está incompleto.</p>
        ) : null}
        {hasUsableEmail && mailtoHref ? (
          <a
            href={mailtoHref}
            className="w-fit rounded-md bg-slate-900 px-4 py-2 text-sm font-medium !text-white hover:bg-slate-800 hover:!text-white"
          >
            Contactar usuario
          </a>
        ) : (
          <p className="text-sm text-slate-600">Email no disponible</p>
        )}
      </section>

      {detail.isDeleted ? null : detail.canDeleteAdministratively ? (
        <JobDeletePanel jobId={detail.id} />
      ) : (
        <p className="text-sm text-slate-600">
          Esta publicación no se puede eliminar administrativamente.
        </p>
      )}
    </article>
  );
}
