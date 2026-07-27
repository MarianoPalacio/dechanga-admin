/**
 * Vista server-rendered del detalle de una verificación (solo lectura).
 * Las imágenes usan <img> con Signed URLs internas (no next/image / hosts abiertos).
 */

import Link from "next/link";

import { LogoutButton } from "@/features/auth/components/LogoutButton";
import { VerificationDecisionPanel } from "@/features/verifications/components/VerificationDecisionPanel";
import { formatDateTimeInArgentina } from "@/features/verifications/schemas/normalize-verification";
import {
  PENDING_VERIFICATION_STATUS,
  VerificationDetail,
  VerificationDocumentView,
  VerificationStatus,
} from "@/features/verifications/types/verification";
import { AuthMode } from "@/lib/auth/types";

/**
 * Etiqueta legible de estado.
 */
function statusLabel(status: VerificationStatus | "unknown"): string {
  switch (status) {
    case "pending_review":
      return "Pendiente de revisión";
    case "approved":
      return "Aprobada";
    case "rejected":
      return "Rechazada";
    default:
      return "Estado desconocido";
  }
}

/**
 * Formatea fecha o muestra guión.
 */
function formatOptionalDate(date: Date | null): string {
  return date ? formatDateTimeInArgentina(date) : "—";
}

/**
 * Formatea booleano de consentimiento.
 */
function formatConsent(value: boolean | null): string {
  if (value === true) {
    return "Sí";
  }
  if (value === false) {
    return "No";
  }
  return "—";
}

/**
 * Título accesible por slot de documento.
 */
function documentTitle(slot: VerificationDocumentView["slot"]): string {
  switch (slot) {
    case "selfie":
      return "Selfie";
    case "dni_front":
      return "Frente del DNI";
    case "dni_back":
      return "Dorso del DNI";
  }
}

/**
 * Alt accesible por slot.
 */
function documentAlt(slot: VerificationDocumentView["slot"]): string {
  switch (slot) {
    case "selfie":
      return "Selfie del usuario";
    case "dni_front":
      return "Frente del documento";
    case "dni_back":
      return "Dorso del documento";
  }
}

/**
 * Renderiza un bloque de documentación con degradación controlada.
 */
function DocumentCard({ document }: { document: VerificationDocumentView }) {
  return (
    <figure className="flex flex-col gap-2 rounded-md border border-slate-200 bg-white p-3">
      <figcaption className="text-sm font-medium text-slate-900">
        {documentTitle(document.slot)}
      </figcaption>
      {document.status === "available" ? (
        // Signed URL generada en servidor; next/image requeriría remotePatterns amplios.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={document.signedUrl}
          alt={documentAlt(document.slot)}
          className="max-h-80 w-full rounded object-contain bg-slate-100"
        />
      ) : null}
      {document.status === "missing" ? (
        <p className="text-sm text-slate-500">
          {document.slot === "dni_back"
            ? "No se adjuntó dorso del DNI."
            : "Archivo no disponible."}
        </p>
      ) : null}
      {document.status === "inaccessible" ? (
        <p className="text-sm text-slate-500">No se pudo acceder al archivo.</p>
      ) : null}
      {document.status === "unsupported" ? (
        <p className="text-sm text-slate-500">Referencia de archivo no soportada.</p>
      ) : null}
      {document.status === "deleted_by_policy" ? (
        <p className="text-sm text-slate-600">
          Archivo eliminado por política de conservación.
        </p>
      ) : null}
    </figure>
  );
}

type VerificationDetailViewProps = {
  detail: VerificationDetail;
  mode: AuthMode;
};

/**
 * Pantalla de detalle administrativa.
 */
export function VerificationDetailView({ detail, mode }: VerificationDetailViewProps) {
  const hasAudit =
    detail.reviewedAt !== null ||
    detail.reviewedBy !== null ||
    detail.reviewNotes !== null ||
    detail.documentsDeletedAt !== null;
  const canDecide = detail.status === PENDING_VERIFICATION_STATUS;

  return (
    <section className="mx-auto flex w-full max-w-5xl flex-col gap-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex flex-col gap-2">
          <Link
            href="/verifications"
            className="text-sm font-medium text-slate-600 underline-offset-2 hover:text-slate-900 hover:underline"
          >
            ← Volver a verificaciones
          </Link>
          <h1 className="text-2xl font-semibold text-slate-900">Detalle de verificación</h1>
          <div className="flex flex-wrap items-center gap-3 text-sm text-slate-700">
            <span className="inline-flex rounded bg-slate-100 px-2 py-0.5 font-medium text-slate-900">
              {statusLabel(detail.status)}
            </span>
            <span>Envío: {formatOptionalDate(detail.submittedAt)}</span>
          </div>
        </div>
        <LogoutButton mode={mode} />
      </div>

      {canDecide ? <VerificationDecisionPanel routeId={detail.routeId} /> : null}

      {!canDecide && detail.status !== "unknown" ? (
        <p
          role="status"
          className="rounded-md border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700"
        >
          Esta verificación ya fue revisada. No se permiten nuevas decisiones en este Gate.
        </p>
      ) : null}

      {detail.documentsDeletedAt ? (
        <div
          role="status"
          className="rounded-md border border-slate-300 bg-slate-50 px-4 py-3 text-sm text-slate-800"
        >
          <p className="font-semibold text-slate-900">Documentación eliminada</p>
          <p className="mt-1">
            Los archivos sensibles de esta verificación fueron eliminados de acuerdo con la política
            de conservación de datos.
          </p>
          <p className="mt-2 text-slate-600">
            Fecha de eliminación: {formatOptionalDate(detail.documentsDeletedAt)}
          </p>
        </div>
      ) : null}

      {detail.userMissing ? (
        <p
          role="status"
          className="rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950"
        >
          El documento de usuario asociado no está disponible. Se muestran los datos de la
          solicitud.
        </p>
      ) : null}

      <section className="flex flex-col gap-3" aria-labelledby="user-data-heading">
        <h2 id="user-data-heading" className="text-lg font-semibold text-slate-900">
          Datos del usuario
        </h2>
        <dl className="grid gap-3 rounded-md border border-slate-200 bg-white p-4 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-slate-500">Nombre completo</dt>
            <dd className="font-medium text-slate-900">{detail.displayName}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Email</dt>
            <dd className="font-medium text-slate-900">{detail.email ?? "—"}</dd>
          </div>
          <div>
            <dt className="text-slate-500">UID</dt>
            <dd className="font-medium text-slate-900">{detail.maskedUserId}</dd>
          </div>
          <div>
            <dt className="text-slate-500">DNI</dt>
            <dd className="font-medium text-slate-900">{detail.maskedDni ?? "—"}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Fecha de nacimiento</dt>
            <dd className="font-medium text-slate-900">
              {detail.dateOfBirth ? formatDateTimeInArgentina(detail.dateOfBirth) : "—"}
            </dd>
          </div>
        </dl>
      </section>

      <section className="flex flex-col gap-3" aria-labelledby="documents-heading">
        <h2 id="documents-heading" className="text-lg font-semibold text-slate-900">
          Documentación
        </h2>
        <div className="grid gap-4 md:grid-cols-3">
          {detail.documents.map((document) => (
            <DocumentCard key={document.slot} document={document} />
          ))}
        </div>
      </section>

      <section className="flex flex-col gap-3" aria-labelledby="consents-heading">
        <h2 id="consents-heading" className="text-lg font-semibold text-slate-900">
          Consentimientos y fechas
        </h2>
        <dl className="grid gap-3 rounded-md border border-slate-200 bg-white p-4 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-slate-500">Privacidad aceptada</dt>
            <dd className="font-medium text-slate-900">{formatConsent(detail.privacyAccepted)}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Fecha aceptación de privacidad</dt>
            <dd className="font-medium text-slate-900">
              {formatOptionalDate(detail.privacyAcceptedAt)}
            </dd>
          </div>
          <div>
            <dt className="text-slate-500">Términos aceptados</dt>
            <dd className="font-medium text-slate-900">{formatConsent(detail.termsAccepted)}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Fecha aceptación de términos</dt>
            <dd className="font-medium text-slate-900">
              {formatOptionalDate(detail.termsAcceptedAt)}
            </dd>
          </div>
          <div>
            <dt className="text-slate-500">Fecha de creación</dt>
            <dd className="font-medium text-slate-900">{formatOptionalDate(detail.createdAt)}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Fecha de envío</dt>
            <dd className="font-medium text-slate-900">{formatOptionalDate(detail.submittedAt)}</dd>
          </div>
        </dl>
      </section>

      {hasAudit ? (
        <section className="flex flex-col gap-3" aria-labelledby="audit-heading">
          <h2 id="audit-heading" className="text-lg font-semibold text-slate-900">
            Auditoría
          </h2>
          <dl className="grid gap-3 rounded-md border border-slate-200 bg-white p-4 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-slate-500">Revisado el</dt>
              <dd className="font-medium text-slate-900">{formatOptionalDate(detail.reviewedAt)}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Revisado por</dt>
              <dd className="font-medium text-slate-900">{detail.reviewedBy ?? "—"}</dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-slate-500">Notas de revisión</dt>
              <dd className="font-medium whitespace-pre-wrap text-slate-900">
                {detail.reviewNotes ?? "—"}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500">Documentos eliminados el</dt>
              <dd className="font-medium text-slate-900">
                {formatOptionalDate(detail.documentsDeletedAt)}
              </dd>
            </div>
          </dl>
        </section>
      ) : null}
    </section>
  );
}
