/**
 * Listado server-rendered de verificaciones pendientes (solo lectura).
 */

import { LogoutButton } from "@/features/auth/components/LogoutButton";
import { formatDateTimeInArgentina } from "@/features/verifications/schemas/normalize-verification";
import {
  listPendingVerifications,
  PENDING_VERIFICATIONS_QUERY_LIMIT,
} from "@/features/verifications/services/list-pending-verifications";
import { PendingVerificationListItem } from "@/features/verifications/types/verification";
import { getAdminSession } from "@/lib/auth/session";

/**
 * Celda de fecha legible en zona Argentina; guión si falta.
 */
function SubmittedAtCell({ submittedAt }: { submittedAt: Date | null }) {
  if (!submittedAt) {
    return <span className="text-slate-500">—</span>;
  }

  return <time dateTime={submittedAt.toISOString()}>{formatDateTimeInArgentina(submittedAt)}</time>;
}

/**
 * Tabla accesible de filas pendientes.
 */
function PendingVerificationsTable({ items }: { items: PendingVerificationListItem[] }) {
  return (
    <div className="overflow-x-auto rounded-md border border-slate-200 bg-white">
      <table className="min-w-full text-left text-sm text-slate-800">
        <caption className="sr-only">Verificaciones de identidad pendientes de revisión</caption>
        <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-600">
          <tr>
            <th scope="col" className="px-4 py-3 font-medium">
              Usuario
            </th>
            <th scope="col" className="px-4 py-3 font-medium">
              Email
            </th>
            <th scope="col" className="px-4 py-3 font-medium">
              Fecha de envío
            </th>
            <th scope="col" className="px-4 py-3 font-medium">
              Estado
            </th>
            <th scope="col" className="px-4 py-3 font-medium">
              Acción
            </th>
          </tr>
        </thead>
        <tbody>
          {items.map((item) => (
            <tr key={item.id} className="border-b border-slate-100 last:border-0">
              <td className="px-4 py-3 font-medium text-slate-900">{item.displayName}</td>
              <td className="px-4 py-3">{item.email ?? "—"}</td>
              <td className="px-4 py-3">
                <SubmittedAtCell submittedAt={item.submittedAt} />
              </td>
              <td className="px-4 py-3">
                <span className="inline-flex rounded bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-900">
                  Pendiente de revisión
                </span>
              </td>
              <td className="px-4 py-3">
                <button
                  type="button"
                  disabled
                  className="cursor-not-allowed rounded border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-400"
                  title="Disponible en el próximo Gate"
                  aria-label="Ver detalle: disponible en el próximo Gate"
                >
                  Ver
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/**
 * Pantalla del módulo: lista real desde Firestore Admin (sin acciones de escritura).
 */
export async function VerificationsPendingList() {
  const session = await getAdminSession();
  if (!session) {
    return null;
  }

  const result = await listPendingVerifications();

  return (
    <section className="mx-auto flex w-full max-w-5xl flex-col gap-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex flex-col gap-2">
          <h1 className="text-2xl font-semibold text-slate-900">Verificaciones de identidad</h1>
          <p className="text-sm text-slate-600">
            Solo lectura. Se muestran hasta {PENDING_VERIFICATIONS_QUERY_LIMIT} solicitudes con
            estado pendiente de revisión.
          </p>
        </div>
        <LogoutButton mode={session.mode} />
      </div>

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
          No hay verificaciones pendientes.
        </p>
      ) : null}

      {result.status === "ok" && result.items.length > 0 ? (
        <PendingVerificationsTable items={result.items} />
      ) : null}
    </section>
  );
}
