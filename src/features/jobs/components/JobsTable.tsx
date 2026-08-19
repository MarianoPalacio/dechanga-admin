/**
 * Tabla y tarjetas del listado administrativo de publicaciones.
 */

import Link from "next/link";

import {
  formatJobDeletionLabel,
  formatJobProductStatusLabel,
} from "@/features/jobs/schemas/normalize-job";
import { JobListItem } from "@/features/jobs/types/job";
import { formatDateTimeInArgentina } from "@/features/verifications/schemas/normalize-verification";

type JobsTableProps = {
  items: JobListItem[];
};

/**
 * Fecha de creación o “No disponible”.
 */
function CreatedAtCell({ value }: { value: Date | null }) {
  if (!value) {
    return <span className="text-slate-500">No disponible</span>;
  }

  return <time dateTime={value.toISOString()}>{formatDateTimeInArgentina(value)}</time>;
}

/**
 * Badge de status de producto.
 */
function StatusBadge({ status }: { status: JobListItem["status"] }) {
  const className =
    status === "pending"
      ? "bg-amber-50 text-amber-900"
      : status === "finished"
        ? "bg-emerald-50 text-emerald-900"
        : status === "rejected"
          ? "bg-red-50 text-red-900"
          : "bg-slate-100 text-slate-700";

  return (
    <span className={`inline-flex rounded px-2 py-0.5 text-xs font-medium ${className}`}>
      {formatJobProductStatusLabel(status)}
    </span>
  );
}

/**
 * Listado responsive: cards en móvil, tabla desde md.
 */
export function JobsTable({ items }: JobsTableProps) {
  return (
    <>
      <ul className="flex flex-col gap-3 md:hidden">
        {items.map((item) => (
          <li
            key={item.id}
            className="rounded-md border border-slate-200 bg-white p-4 shadow-sm"
          >
            <p className="font-medium text-slate-900">{item.title}</p>
            <p className="mt-1 text-sm text-slate-600">{item.ownerDisplayName}</p>
            <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
              <StatusBadge status={item.status} />
              <span className="text-slate-600">{formatJobDeletionLabel(item.isDeleted)}</span>
            </div>
            <p className="mt-2 text-sm text-slate-600">
              <CreatedAtCell value={item.createdAt} />
            </p>
            <Link
              href={`/jobs/${item.id}`}
              className="mt-3 inline-flex rounded border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50"
            >
              Ver
            </Link>
          </li>
        ))}
      </ul>

      <div className="hidden overflow-x-auto rounded-md border border-slate-200 bg-white md:block">
        <table className="min-w-full text-left text-sm text-slate-800">
          <caption className="sr-only">Publicaciones de DeChanga</caption>
          <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-600">
            <tr>
              <th scope="col" className="px-4 py-3 font-medium">
                Publicación
              </th>
              <th scope="col" className="px-4 py-3 font-medium">
                Propietario
              </th>
              <th scope="col" className="px-4 py-3 font-medium">
                Fecha
              </th>
              <th scope="col" className="px-4 py-3 font-medium">
                Estado
              </th>
              <th scope="col" className="px-4 py-3 font-medium">
                Eliminación
              </th>
              <th scope="col" className="px-4 py-3 font-medium">
                Acción
              </th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <tr key={item.id} className="border-b border-slate-100 last:border-0">
                <td className="px-4 py-3 font-medium text-slate-900">{item.title}</td>
                <td className="px-4 py-3">{item.ownerDisplayName}</td>
                <td className="px-4 py-3">
                  <CreatedAtCell value={item.createdAt} />
                </td>
                <td className="px-4 py-3">
                  <StatusBadge status={item.status} />
                </td>
                <td className="px-4 py-3">{formatJobDeletionLabel(item.isDeleted)}</td>
                <td className="px-4 py-3">
                  <Link
                    href={`/jobs/${item.id}`}
                    className="inline-flex rounded border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50"
                  >
                    Ver
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
