/**
 * Servicio server-only: listado paginado de jobs por created_at DESC.
 * Cursor = id del último documento; startAfter sobre su snapshot.
 */

import "server-only";

import {
  JOB_LIST_PAGE_SIZE,
  isValidJobDocumentId,
  sliceJobListPage,
} from "@/features/jobs/schemas/job-list-cursor";
import { normalizeJobListItem, resolveJobOwnerUserId } from "@/features/jobs/schemas/normalize-job";
import { JobListItem } from "@/features/jobs/types/job";
import { getFirebaseAdminFirestore } from "@/lib/firebase/admin";
import { AppError } from "@/lib/errors/app-error";

export type ListJobsResult =
  | {
      status: "ok";
      items: JobListItem[];
      hasMore: boolean;
      nextCursor: string | null;
      pageSize: number;
    }
  | { status: "error"; code: string };

/**
 * Extrae código de error Firestore de forma segura.
 */
function readErrorCode(error: unknown): string | undefined {
  if (typeof error !== "object" || error === null || !("code" in error)) {
    return undefined;
  }

  const code = (error as { code: unknown }).code;
  if (typeof code === "string" || typeof code === "number") {
    return String(code);
  }

  return undefined;
}

/**
 * Log técnico sin títulos, emails ni UIDs.
 */
function logListJobsFailure(stage: string, error: unknown): void {
  console.error("[jobs] listJobs failed", {
    stage,
    isError: error instanceof Error,
    name: error instanceof Error ? error.name : undefined,
    message: error instanceof Error ? error.message : String(error),
    code: readErrorCode(error),
    mappedCode: error instanceof AppError ? error.code : undefined,
  });
}

/**
 * Lista una página de publicaciones más recientes primero.
 */
export async function listJobs(cursorJobId: string | null): Promise<ListJobsResult> {
  let stage = "init_firestore";

  try {
    if (cursorJobId && !isValidJobDocumentId(cursorJobId)) {
      return { status: "error", code: "INVALID_CURSOR" };
    }

    const firestore = getFirebaseAdminFirestore();
    const jobsCollection = firestore.collection("jobs");

    stage = "cursor";
    let query = jobsCollection.orderBy("created_at", "desc").limit(JOB_LIST_PAGE_SIZE + 1);

    if (cursorJobId) {
      const cursorSnapshot = await jobsCollection.doc(cursorJobId).get();
      if (!cursorSnapshot.exists) {
        return { status: "error", code: "INVALID_CURSOR" };
      }

      query = jobsCollection
        .orderBy("created_at", "desc")
        .startAfter(cursorSnapshot)
        .limit(JOB_LIST_PAGE_SIZE + 1);
    }

    stage = "query_jobs";
    const snapshot = await query.get();

    stage = "enrich_users";
    const ownerIds = new Set<string>();
    for (const doc of snapshot.docs) {
      const ownerUserId = resolveJobOwnerUserId(doc.data() as Record<string, unknown>);
      if (ownerUserId) {
        ownerIds.add(ownerUserId);
      }
    }

    const userRefs = [...ownerIds].map((userId) => firestore.collection("users").doc(userId));
    const userSnapshots = userRefs.length > 0 ? await firestore.getAll(...userRefs) : [];
    const usersById = new Map<string, Record<string, unknown> | null>();
    for (const userSnapshot of userSnapshots) {
      usersById.set(
        userSnapshot.id,
        userSnapshot.exists ? (userSnapshot.data() as Record<string, unknown>) : null,
      );
    }

    stage = "normalize";
    const normalized: JobListItem[] = [];
    for (const doc of snapshot.docs) {
      const data = doc.data() as Record<string, unknown>;
      const ownerUserId = resolveJobOwnerUserId(data);
      const item = normalizeJobListItem(
        { id: doc.id, data },
        { data: ownerUserId ? (usersById.get(ownerUserId) ?? null) : null },
      );
      if (item) {
        normalized.push(item);
      }
    }

    const page = sliceJobListPage(normalized, JOB_LIST_PAGE_SIZE);

    return {
      status: "ok",
      items: page.items,
      hasMore: page.hasMore,
      nextCursor: page.nextCursor,
      pageSize: JOB_LIST_PAGE_SIZE,
    };
  } catch (error) {
    logListJobsFailure(stage, error);
    const message = error instanceof Error ? error.message : "";
    const code = readErrorCode(error) ?? "";
    if (
      message.includes("FAILED_PRECONDITION") ||
      message.toLowerCase().includes("requires an index") ||
      code === "failed-precondition" ||
      code === "9"
    ) {
      return { status: "error", code: "FIRESTORE_INDEX_REQUIRED" };
    }

    return { status: "error", code: "FIRESTORE_READ_FAILED" };
  }
}
