/**
 * Normalización de filas del historial de verificaciones (Gate 3.4).
 */

import { truncateReviewNotesSummary } from "@/features/verifications/schemas/verification-list-filters";
import {
  buildUserDisplayName,
  maskUserId,
  parseVerificationStatus,
  resolveSubmittedAt,
  resolveVerificationUserId,
  toSafeDate,
} from "@/features/verifications/schemas/normalize-verification";
import { encodeVerificationRouteId } from "@/features/verifications/lib/verification-route-id";
import { VerificationListItem } from "@/features/verifications/types/verification";

type RawListVerificationInput = {
  id: string;
  data: Record<string, unknown>;
  documentCreateTime: Date | null;
};

type RawListUserInput = {
  data: Record<string, unknown> | null;
};

/**
 * Elige la fecha visible según el estado.
 */
export function resolveListDisplayAt(fields: {
  status: VerificationListItem["status"];
  submittedAt: Date | null;
  reviewedAt: Date | null;
}): Date | null {
  if (fields.status === "approved" || fields.status === "rejected") {
    return fields.reviewedAt ?? fields.submittedAt;
  }

  return fields.submittedAt ?? fields.reviewedAt;
}

/**
 * Normaliza verificación + usuario a fila de historial.
 * Omite status desconocido o sin uid/routeId.
 */
export function normalizeVerificationListItem(
  verification: RawListVerificationInput,
  user: RawListUserInput,
): VerificationListItem | null {
  const status = parseVerificationStatus(verification.data.status);
  if (!status) {
    return null;
  }

  const userId = resolveVerificationUserId(verification.data);
  if (!userId) {
    return null;
  }

  const routeId = encodeVerificationRouteId(userId, verification.id);
  if (!routeId) {
    return null;
  }

  const userData = user.data ?? {};
  const email =
    typeof userData.email === "string" && userData.email.trim().length > 0
      ? userData.email.trim()
      : typeof verification.data.email === "string" && verification.data.email.trim().length > 0
        ? verification.data.email.trim()
        : null;

  const submittedAt = resolveSubmittedAt({
    privacyAcceptedAt: verification.data.privacy_accepted_at,
    termsAcceptedAt: verification.data.terms_accepted_at,
    submittedAt: verification.data.submitted_at,
    createdAt: verification.data.created_at,
    documentCreateTime: verification.documentCreateTime,
  });
  const reviewedAt = toSafeDate(verification.data.reviewed_at);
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
      firstName: userData.first_name ?? userData.firstName ?? verification.data.first_name,
      lastName: userData.last_name ?? userData.lastName ?? verification.data.last_name,
      displayName: userData.display_name ?? userData.displayName,
      name: userData.name,
      email,
      userId,
    }),
    email,
    submittedAt,
    reviewedAt,
    displayAt: resolveListDisplayAt({ status, submittedAt, reviewedAt }),
    reviewedByMasked: reviewedBy ? maskUserId(reviewedBy) : null,
    reviewNotesSummary: truncateReviewNotesSummary(reviewNotes),
    documentsDeleted:
      verification.data.documents_deleted_at !== null &&
      verification.data.documents_deleted_at !== undefined,
  };
}
