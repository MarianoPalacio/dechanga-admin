/**
 * Servicio server-only: oculta un job (is_deleted) en transacción Firestore.
 * No cambia status, applications, negotiation ni payments.
 */

import "server-only";

import { FieldValue } from "firebase-admin/firestore";

import {
  ADMINISTRATIVE_JOB_DELETE_FIELD_NAMES,
  authorizeJobDeleteSession,
  buildAdministrativeDeleteFieldValues,
  evaluateAdministrativeJobDeletion,
  resolveAdminActorFromSession,
} from "@/features/jobs/schemas/delete-job";
import { isValidJobDocumentId } from "@/features/jobs/schemas/job-list-cursor";
import { getFirebaseAdminFirestore } from "@/lib/firebase/admin";
import { AdminSession } from "@/lib/auth/types";
import { AppError } from "@/lib/errors/app-error";

export type DeleteJobResult =
  | { status: "ok"; code: "OK_DELETED" | "JOB_ALREADY_DELETED" }
  | { status: "error"; code: string };

/**
 * Marca la publicación como eliminada de forma idempotente.
 */
export async function deleteJobAdministratively(params: {
  jobId: string;
  session: AdminSession;
}): Promise<DeleteJobResult> {
  if (authorizeJobDeleteSession(params.session) !== "ok") {
    return { status: "error", code: "PERMISSION_DENIED" };
  }

  if (!isValidJobDocumentId(params.jobId)) {
    return { status: "error", code: "INVALID_JOB_ID" };
  }

  let adminUserId: string;
  try {
    adminUserId = resolveAdminActorFromSession(params.session);
  } catch {
    return { status: "error", code: "PERMISSION_DENIED" };
  }

  try {
    const firestore = getFirebaseAdminFirestore();
    const jobRef = firestore.collection("jobs").doc(params.jobId);

    const outcome = await firestore.runTransaction(async (transaction) => {
      const snapshot = await transaction.get(jobRef);
      if (!snapshot.exists) {
        throw new AppError("Publicación no encontrada.", {
          code: "JOB_NOT_FOUND",
          statusCode: 404,
        });
      }

      const data = snapshot.data() as Record<string, unknown>;
      const decision = evaluateAdministrativeJobDeletion(data);

      if (decision.outcome === "already_deleted") {
        return "JOB_ALREADY_DELETED" as const;
      }

      if (decision.outcome === "forbidden") {
        throw new AppError("Eliminación no permitida.", {
          code: decision.code,
          statusCode: 409,
        });
      }

      const fields = buildAdministrativeDeleteFieldValues(adminUserId);
      transaction.update(jobRef, {
        [ADMINISTRATIVE_JOB_DELETE_FIELD_NAMES.isDeleted]: fields.is_deleted,
        [ADMINISTRATIVE_JOB_DELETE_FIELD_NAMES.deletedBy]: fields.admin_deleted_by,
        [ADMINISTRATIVE_JOB_DELETE_FIELD_NAMES.deletedAt]: FieldValue.serverTimestamp(),
      });

      return "OK_DELETED" as const;
    });

    console.info("[jobs] deleteJobAdministratively ok", {
      code: outcome,
      jobIdLength: params.jobId.length,
    });

    return { status: "ok", code: outcome };
  } catch (error) {
    if (error instanceof AppError) {
      console.error("[jobs] deleteJobAdministratively failed", { code: error.code });
      return { status: "error", code: error.code };
    }

    console.error("[jobs] deleteJobAdministratively failed", {
      code: "FIRESTORE_TRANSACTION_FAILED",
    });
    return { status: "error", code: "FIRESTORE_TRANSACTION_FAILED" };
  }
}
