/**
 * Normalización defensiva de documentos Firestore de verificaciones y usuarios.
 * No expone DNI, fotos ni URLs sensibles. Sin importar firebase-admin (testeable en Node).
 */

import { encodeVerificationRouteId } from "@/features/verifications/lib/verification-route-id";
import {
  PENDING_VERIFICATION_STATUS,
  PendingVerificationListItem,
  VERIFICATION_STATUSES,
  VerificationStatus,
} from "@/features/verifications/types/verification";

const ARGENTINA_TIME_ZONE = "America/Argentina/Buenos_Aires";

/**
 * Convierte un valor Firestore/JS a Date, o null si no es interpretable.
 * Acepta Date, Timestamp (vía toDate) y epoch/ISO string.
 */
export function toSafeDate(value: unknown): Date | null {
  if (value === null || value === undefined) {
    return null;
  }

  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value;
  }

  if (typeof value === "object" && value !== null && "toDate" in value) {
    const candidate = value as { toDate?: () => Date };
    if (typeof candidate.toDate === "function") {
      try {
        const date = candidate.toDate();
        return date instanceof Date && !Number.isNaN(date.getTime()) ? date : null;
      } catch {
        return null;
      }
    }
  }

  if (
    typeof value === "object" &&
    value !== null &&
    "seconds" in value &&
    typeof (value as { seconds: unknown }).seconds === "number"
  ) {
    const seconds = (value as { seconds: number }).seconds;
    const nanos =
      "nanoseconds" in value && typeof (value as { nanoseconds: unknown }).nanoseconds === "number"
        ? (value as { nanoseconds: number }).nanoseconds
        : 0;
    const date = new Date(seconds * 1000 + nanos / 1_000_000);
    return Number.isNaN(date.getTime()) ? null : date;
  }

  if (typeof value === "string" || typeof value === "number") {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : date;
  }

  return null;
}

/**
 * Extrae uid del documento de verificación (campos auditados + alias tolerante).
 */
export function resolveVerificationUserId(data: Record<string, unknown>): string | null {
  if (typeof data.uid === "string" && data.uid.trim().length > 0) {
    return data.uid.trim();
  }

  if (typeof data.user_id === "string" && data.user_id.trim().length > 0) {
    return data.user_id.trim();
  }

  return null;
}

/**
 * Enmascara un UID completo para UI (extremos visibles).
 */
export function maskUserId(userId: string): string {
  const trimmed = userId.trim();
  if (trimmed.length <= 8) {
    return "***";
  }

  return `${trimmed.slice(0, 4)}…${trimmed.slice(-4)}`;
}

/**
 * Enmascara un DNI numérico: solo últimos dígitos visibles.
 */
export function maskDniNumber(value: unknown): string | null {
  if (typeof value !== "string" && typeof value !== "number") {
    return null;
  }

  const digits = String(value).replace(/\D/g, "");
  if (digits.length < 4) {
    return digits.length === 0 ? null : "***";
  }

  const visible = digits.slice(-3);
  return `${"*".repeat(Math.max(digits.length - 3, 3))}${visible}`;
}

/**
 * Interpreta booleanos de consentimiento de forma defensiva.
 */
export function parseOptionalBoolean(value: unknown): boolean | null {
  if (typeof value === "boolean") {
    return value;
  }

  return null;
}

/**
 * Valida que el status sea uno de los permitidos por el dominio móvil.
 */
export function parseVerificationStatus(value: unknown): VerificationStatus | null {
  if (typeof value !== "string") {
    return null;
  }

  return (VERIFICATION_STATUSES as readonly string[]).includes(value)
    ? (value as VerificationStatus)
    : null;
}

/**
 * Formatea una fecha para UI en zona horaria de Argentina (solo servidor).
 */
export function formatDateTimeInArgentina(date: Date): string {
  return new Intl.DateTimeFormat("es-AR", {
    timeZone: ARGENTINA_TIME_ZONE,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
}

/**
 * Elige la mejor fecha de envío entre campos documentados / metadatos.
 */
export function resolveSubmittedAt(fields: {
  privacyAcceptedAt: unknown;
  termsAcceptedAt: unknown;
  submittedAt: unknown;
  createdAt: unknown;
  documentCreateTime: Date | null;
}): Date | null {
  return (
    toSafeDate(fields.submittedAt) ??
    toSafeDate(fields.createdAt) ??
    toSafeDate(fields.privacyAcceptedAt) ??
    toSafeDate(fields.termsAcceptedAt) ??
    fields.documentCreateTime
  );
}

/**
 * Construye un nombre visible a partir de campos opcionales del usuario.
 */
export function buildUserDisplayName(fields: {
  firstName: unknown;
  lastName: unknown;
  displayName: unknown;
  name: unknown;
  email: unknown;
  userId: string;
}): string {
  const firstName = typeof fields.firstName === "string" ? fields.firstName.trim() : "";
  const lastName = typeof fields.lastName === "string" ? fields.lastName.trim() : "";
  const composed = `${firstName} ${lastName}`.trim();
  if (composed.length > 0) {
    return composed;
  }

  if (typeof fields.displayName === "string" && fields.displayName.trim().length > 0) {
    return fields.displayName.trim();
  }

  if (typeof fields.name === "string" && fields.name.trim().length > 0) {
    return fields.name.trim();
  }

  if (typeof fields.email === "string" && fields.email.trim().length > 0) {
    return fields.email.trim();
  }

  return "Usuario";
}

type RawVerificationInput = {
  id: string;
  data: Record<string, unknown>;
  documentCreateTime: Date | null;
};

type RawUserInput = {
  data: Record<string, unknown> | null;
};

/**
 * Normaliza un documento de verificación (+ usuario opcional) a fila de listado.
 * Devuelve null si el documento no es usable (status inválido o sin uid).
 */
export function normalizePendingVerification(
  verification: RawVerificationInput,
  user: RawUserInput,
): PendingVerificationListItem | null {
  const status = parseVerificationStatus(verification.data.status);
  if (status !== PENDING_VERIFICATION_STATUS) {
    return null;
  }

  const userId = resolveVerificationUserId(verification.data);
  if (!userId) {
    return null;
  }

  const userData = user.data ?? {};
  const email =
    typeof userData.email === "string" && userData.email.trim().length > 0
      ? userData.email.trim()
      : typeof verification.data.email === "string" && verification.data.email.trim().length > 0
        ? verification.data.email.trim()
        : null;

  const routeId = encodeVerificationRouteId(userId, verification.id);
  if (!routeId) {
    return null;
  }

  return {
    id: verification.id,
    routeId,
    userId,
    status,
    submittedAt: resolveSubmittedAt({
      privacyAcceptedAt: verification.data.privacy_accepted_at,
      termsAcceptedAt: verification.data.terms_accepted_at,
      submittedAt: verification.data.submitted_at,
      createdAt: verification.data.created_at,
      documentCreateTime: verification.documentCreateTime,
    }),
    displayName: buildUserDisplayName({
      firstName: userData.first_name ?? userData.firstName ?? verification.data.first_name,
      lastName: userData.last_name ?? userData.lastName ?? verification.data.last_name,
      displayName: userData.display_name ?? userData.displayName,
      name: userData.name,
      email,
      userId,
    }),
    email,
  };
}
