/**
 * Tabla del historial de verificaciones.
 */

import Link from "next/link";

import { formatDateTimeInArgentina } from "@/features/verifications/schemas/normalize-verification";
import { formatVerificationStatusLabel } from "@/features/verifications/schemas/verification-list-filters";
import { VerificationListItem } from "@/features/verifications/types/verification";

type VerificationTableProps = {
  items: VerificationListItem[];
};

/**
 * Badge de estado en español.
 */
function StatusBadge({ status }: { status: VerificationListItem["status"] }) {
  const label = formatVerificationStatusLabel(status);
  const className =
    status === "pending_review"
      ? "bg-amber-50 text-amber-900"
      : status === "approved"
        ? "bg-emerald-50 text-emerald-900"
        : "bg-red-50 text-red-900";

  return (
    <span className={`inline-flex rounded px-2 py-0.5 text-xs font-medium ${className}`}>
      {label}
    </span>
  );
}

/**
 * Fecha legible o “No disponible”.
 */
function DateCell({ value }: { value: Date | null }) {
  if (!value) {
    return <span className="text-slate-500">No disponible</span>;
  }

  return <time dateTime={value.toISOString()}>{formatDateTimeInArgentina(value)}</time>;
}

/**
 * Tabla accesible del listado histórico.
 */
export function VerificationTable({ items }: VerificationTableProps) {
  return (
    <div className="overflow-x-auto rounded-md border border-slate-200 bg-white">
      <table className="min-w-full text-left text-sm text-slate-800">
        <caption className="sr-only">Historial de verificaciones de identidad</caption>
        <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-600">
          <tr>
            <th scope="col" className="px-4 py-3 font-medium">
              Usuario
            </th>
            <th scope="col" className="px-4 py-3 font-medium">
              Email
            </th>
            <th scope="col" className="px-4 py-3 font-medium">
              Estado
            </th>
            <th scope="col" className="px-4 py-3 font-medium">
              Fecha
            </th>
            <th scope="col" className="px-4 py-3 font-medium">
              Revisado por
            </th>
            <th scope="col" className="px-4 py-3 font-medium">
              Observación
            </th>
            <th scope="col" className="px-4 py-3 font-medium">
              Documentación
            </th>
            <th scope="col" className="px-4 py-3 font-medium">
              Acción
            </th>
          </tr>
        </thead>
        <tbody>
          {items.map((item) => (
            <tr key={`${item.userId}-${item.id}`} className="border-b border-slate-100 last:border-0">
              <td className="px-4 py-3">
                <div className="font-medium text-slate-900">{item.displayName}</div>
                <div className="text-xs text-slate-500">{item.maskedUserId}</div>
              </td>
              <td className="px-4 py-3">{item.email ?? "—"}</td>
              <td className="px-4 py-3">
                <StatusBadge status={item.status} />
              </td>
              <td className="px-4 py-3">
                <DateCell value={item.displayAt} />
              </td>
              <td className="px-4 py-3">{item.reviewedByMasked ?? "—"}</td>
              <td className="max-w-[14rem] px-4 py-3 text-slate-700">{item.reviewNotesSummary}</td>
              <td className="px-4 py-3 text-xs text-slate-600">
                {item.documentsDeleted ? "Documentación eliminada" : "Documentación disponible"}
              </td>
              <td className="px-4 py-3">
                <Link
                  href={`/verifications/${item.routeId}`}
                  className="inline-flex rounded border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50"
                >
                  Ver detalle
                </Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
