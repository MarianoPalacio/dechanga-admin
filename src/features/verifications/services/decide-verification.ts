/**
 * Servicio server-only: aprueba o rechaza una verificación en una transacción Firestore.
 * No borra documentos de Storage. No revierte decisiones previas.
 */

import "server-only";

import { FieldValue } from "firebase-admin/firestore";

import { decodeVerificationRouteId } from "@/features/verifications/lib/verification-route-id";
import {
  assertVerificationUidMatches,
  canDecideVerificationStatus,
  mapDecisionToUserVerified,
  mapDecisionToVerificationStatus,
  VerificationDecision,
  resolveReviewedByFromSession,
} from "@/features/verifications/schemas/verification-decision";
import { getFirebaseAdminFirestore } from "@/lib/firebase/admin";
import { AdminSession } from "@/lib/auth/types";
import { AppError } from "@/lib/errors/app-error";
import { maskUserId } from "@/features/verifications/schemas/normalize-verification";

export type DecideVerificationResult =
  | {
      status: "ok";
      decision: VerificationDecision;
      nextStatus: "approved" | "rejected";
      verified: boolean;
    }
  | {
      status: "error";
      code: string;
    };

type DecideStage =
  | "decode_route"
  | "resolve_reviewer"
  | "transaction"
  | "unknown";

type DecideVerificationParams = {
  routeId: string;
  decision: VerificationDecision;
  notes: string;
  session: AdminSession;
};

export { resolveReviewedByFromSession } from "@/features/verifications/schemas/verification-decision";

/**
 * Enmascara routeId para logs (sin uid/verificationId legibles).
 */
function maskRouteId(routeId: string): string {
  if (routeId.length <= 10) {
    return "***";
  }

  return `${routeId.slice(0, 4)}…${routeId.slice(-4)}`;
}

/**
 * Log técnico sin PII, notas ni paths.
 */
function logDecideFailure(stage: DecideStage, code: string, meta: {
  routeId: string;
  decision: VerificationDecision;
  reviewerId: string | null;
}): void {
  console.error("[verifications] decideVerification failed", {
    stage,
    code,
    decision: meta.decision,
    routeIdMasked: maskRouteId(meta.routeId),
    reviewerMasked: meta.reviewerId ? maskUserId(meta.reviewerId) : null,
  });
}

/**
 * Ejecuta la decisión atómica sobre verificación + users.verified.
 */
export async function decideVerification(
  params: DecideVerificationParams,
): Promise<DecideVerificationResult> {
  let stage: DecideStage = "unknown";
  let reviewerId: string | null = null;

  try {
    if (!params.session.isAdmin) {
      return { status: "error", code: "PERMISSION_DENIED" };
    }

    stage = "decode_route";
    const parts = decodeVerificationRouteId(params.routeId);
    if (!parts) {
      return { status: "error", code: "INVALID_ROUTE_ID" };
    }

    stage = "resolve_reviewer";
    reviewerId = resolveReviewedByFromSession(params.session);

    const nextStatus = mapDecisionToVerificationStatus(params.decision);
    const verified = mapDecisionToUserVerified(params.decision);

    stage = "transaction";
    const firestore = getFirebaseAdminFirestore();
    const verificationRef = firestore
      .collection("users")
      .doc(parts.userId)
      .collection("identity_verifications")
      .doc(parts.verificationId);
    const userRef = firestore.collection("users").doc(parts.userId);

    await firestore.runTransaction(async (transaction) => {
      const verificationSnap = await transaction.get(verificationRef);
      if (!verificationSnap.exists) {
        throw new AppError("Verificación no encontrada.", {
          code: "VERIFICATION_NOT_FOUND",
          statusCode: 404,
        });
      }

      const userSnap = await transaction.get(userRef);
      if (!userSnap.exists) {
        throw new AppError("Usuario no encontrado.", {
          code: "USER_NOT_FOUND",
          statusCode: 404,
        });
      }

      const verificationData = verificationSnap.data() as Record<string, unknown>;
      const uidCheck = assertVerificationUidMatches(verificationData.uid, parts.userId);
      if (!uidCheck.ok) {
        throw new AppError("La verificación no coincide con el usuario.", {
          code: uidCheck.code,
          statusCode: 404,
        });
      }

      if (!canDecideVerificationStatus(verificationData.status)) {
        throw new AppError("La verificación ya fue revisada.", {
          code: "VERIFICATION_ALREADY_REVIEWED",
          statusCode: 409,
        });
      }

      transaction.update(verificationRef, {
        status: nextStatus,
        reviewed_at: FieldValue.serverTimestamp(),
        reviewed_by: reviewerId,
        review_notes: params.notes,
      });

      transaction.update(userRef, {
        verified,
      });
    });

    console.info("[verifications] decideVerification ok", {
      decision: params.decision,
      nextStatus,
      routeIdMasked: maskRouteId(params.routeId),
      reviewerMasked: maskUserId(reviewerId),
    });

    return {
      status: "ok",
      decision: params.decision,
      nextStatus,
      verified,
    };
  } catch (error) {
    if (error instanceof AppError) {
      logDecideFailure(stage, error.code, {
        routeId: params.routeId,
        decision: params.decision,
        reviewerId,
      });
      return { status: "error", code: error.code };
    }

    logDecideFailure(stage, "FIRESTORE_TRANSACTION_FAILED", {
      routeId: params.routeId,
      decision: params.decision,
      reviewerId,
    });
    return { status: "error", code: "FIRESTORE_TRANSACTION_FAILED" };
  }
}
