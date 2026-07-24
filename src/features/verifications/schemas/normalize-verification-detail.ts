/**
 * Normalización del detalle de verificación (solo lectura, sin paths ni DNI completo).
 */

import { encodeVerificationRouteId } from "@/features/verifications/lib/verification-route-id";
import {
  buildUserDisplayName,
  maskDniNumber,
  maskUserId,
  parseOptionalBoolean,
  parseVerificationStatus,
  resolveSubmittedAt,
  resolveVerificationUserId,
  toSafeDate,
} from "@/features/verifications/schemas/normalize-verification";
import { parseStorageObjectRef } from "@/features/verifications/schemas/parse-storage-ref";
import {
  VerificationDetail,
  VerificationDocumentView,
} from "@/features/verifications/types/verification";

export type RawDetailVerificationInput = {
  id: string;
  data: Record<string, unknown>;
  documentCreateTime: Date | null;
};

export type RawDetailUserInput = {
  exists: boolean;
  data: Record<string, unknown> | null;
};

export type SignedDocumentInput = {
  selfie: VerificationDocumentView;
  dniFront: VerificationDocumentView;
  dniBack: VerificationDocumentView;
};

/**
 * Resuelve fecha de nacimiento si apareciera en users o verificación (no auditada hoy).
 */
function resolveDateOfBirth(
  userData: Record<string, unknown>,
  verificationData: Record<string, unknown>,
): Date | null {
  return (
    toSafeDate(userData.date_of_birth) ??
    toSafeDate(userData.birth_date) ??
    toSafeDate(userData.birthday) ??
    toSafeDate(verificationData.date_of_birth) ??
    toSafeDate(verificationData.birth_date)
  );
}

/**
 * Normaliza el detalle combinando verificación + usuario + documentos firmados.
 */
export function normalizeVerificationDetail(
  verification: RawDetailVerificationInput,
  user: RawDetailUserInput,
  documents: SignedDocumentInput,
  fallbackUserId: string,
): VerificationDetail | null {
  const userId = resolveVerificationUserId(verification.data) ?? fallbackUserId;
  if (!userId) {
    return null;
  }

  const routeId = encodeVerificationRouteId(userId, verification.id);
  if (!routeId) {
    return null;
  }

  const status = parseVerificationStatus(verification.data.status) ?? "unknown";
  const userData = user.data ?? {};
  const email =
    typeof userData.email === "string" && userData.email.trim().length > 0
      ? userData.email.trim()
      : typeof verification.data.email === "string" && verification.data.email.trim().length > 0
        ? verification.data.email.trim()
        : null;

  const reviewedByRaw = verification.data.reviewed_by;
  const reviewedBy =
    typeof reviewedByRaw === "string" && reviewedByRaw.trim().length > 0
      ? reviewedByRaw.trim()
      : null;

  const reviewNotesRaw = verification.data.review_notes;
  const reviewNotes =
    typeof reviewNotesRaw === "string" && reviewNotesRaw.trim().length > 0
      ? reviewNotesRaw.trim()
      : null;

  return {
    id: verification.id,
    routeId,
    userId,
    maskedUserId: maskUserId(userId),
    status,
    displayName: buildUserDisplayName({
      firstName: userData.first_name ?? userData.firstName,
      lastName: userData.last_name ?? userData.lastName,
      displayName: userData.display_name ?? userData.displayName,
      name: userData.name,
      email,
      userId,
    }),
    email,
    maskedDni: maskDniNumber(verification.data.dni_number ?? verification.data.dni),
    dateOfBirth: resolveDateOfBirth(userData, verification.data),
    submittedAt: resolveSubmittedAt({
      privacyAcceptedAt: verification.data.privacy_accepted_at,
      termsAcceptedAt: verification.data.terms_accepted_at,
      submittedAt: verification.data.submitted_at,
      createdAt: verification.data.created_at,
      documentCreateTime: verification.documentCreateTime,
    }),
    createdAt: toSafeDate(verification.data.created_at) ?? verification.documentCreateTime,
    privacyAccepted: parseOptionalBoolean(verification.data.privacy_accepted),
    privacyAcceptedAt: toSafeDate(verification.data.privacy_accepted_at),
    termsAccepted: parseOptionalBoolean(verification.data.terms_accepted),
    termsAcceptedAt: toSafeDate(verification.data.terms_accepted_at),
    reviewedAt: toSafeDate(verification.data.reviewed_at),
    reviewedBy,
    reviewNotes,
    documentsDeletedAt: toSafeDate(verification.data.documents_deleted_at),
    userMissing: !user.exists,
    documents: [documents.selfie, documents.dniFront, documents.dniBack],
  };
}

/**
 * Indica si un campo crudo de Storage tiene alguna referencia usable.
 */
export function hasStorageReference(value: unknown): boolean {
  const parsed = parseStorageObjectRef(value);
  return parsed.kind !== "empty";
}
