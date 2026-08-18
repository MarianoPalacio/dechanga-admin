/**
 * Servicio server-only: detalle de un job + usuario propietario.
 */

import "server-only";

import { isValidJobDocumentId } from "@/features/jobs/schemas/job-list-cursor";
import { normalizeJobDetail, resolveJobOwnerUserId } from "@/features/jobs/schemas/normalize-job";
import { JobDetail } from "@/features/jobs/types/job";
import { getFirebaseAdminFirestore } from "@/lib/firebase/admin";

export type GetJobDetailResult =
  | { status: "ok"; detail: JobDetail }
  | { status: "not_found" }
  | { status: "invalid_id" }
  | { status: "error"; code: string };

/**
 * Carga un job por document id y enriquece users/{created_by}.
 */
export async function getJobDetail(jobId: string): Promise<GetJobDetailResult> {
  if (!isValidJobDocumentId(jobId)) {
    return { status: "invalid_id" };
  }

  try {
    const firestore = getFirebaseAdminFirestore();
    const jobSnapshot = await firestore.collection("jobs").doc(jobId).get();
    if (!jobSnapshot.exists) {
      return { status: "not_found" };
    }

    const data = jobSnapshot.data() as Record<string, unknown>;
    const ownerUserId = resolveJobOwnerUserId(data);
    let userData: Record<string, unknown> | null = null;

    if (ownerUserId) {
      const userSnapshot = await firestore.collection("users").doc(ownerUserId).get();
      userData = userSnapshot.exists ? (userSnapshot.data() as Record<string, unknown>) : null;
    }

    const detail = normalizeJobDetail({ id: jobSnapshot.id, data }, { data: userData });
    if (!detail) {
      return { status: "not_found" };
    }

    return { status: "ok", detail };
  } catch (error) {
    console.error("[jobs] getJobDetail failed", {
      isError: error instanceof Error,
      name: error instanceof Error ? error.name : undefined,
    });
    return { status: "error", code: "FIRESTORE_READ_FAILED" };
  }
}
