/**
 * Server Action: eliminar (ocultar) una publicación.
 * Valida sesión admin, input Zod y revalida rutas. Sin writes desde el cliente.
 */

"use server";

import { revalidatePath } from "next/cache";

import {
  authorizeJobDeleteSession,
  deleteJobInputSchema,
  getDeleteJobUserMessage,
} from "@/features/jobs/schemas/delete-job";
import { deleteJobAdministratively } from "@/features/jobs/services/delete-job";
import { getAdminSession } from "@/lib/auth/session";

export type DeleteJobActionResult = {
  status: "ok" | "error";
  code: string;
  message: string;
};

/**
 * Oculta un job a partir de { jobId }. El cliente no envía flags ni uid.
 */
export async function deleteJobAction(rawInput: unknown): Promise<DeleteJobActionResult> {
  const session = await getAdminSession();
  if (authorizeJobDeleteSession(session) !== "ok" || !session) {
    return {
      status: "error",
      code: "PERMISSION_DENIED",
      message: getDeleteJobUserMessage("PERMISSION_DENIED"),
    };
  }

  const parsed = deleteJobInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      status: "error",
      code: "INVALID_JOB_ID",
      message: getDeleteJobUserMessage("INVALID_JOB_ID"),
    };
  }

  const result = await deleteJobAdministratively({
    jobId: parsed.data.jobId,
    session,
  });

  if (result.status === "error") {
    return {
      status: "error",
      code: result.code,
      message: getDeleteJobUserMessage(result.code),
    };
  }

  revalidatePath("/jobs");
  revalidatePath(`/jobs/${parsed.data.jobId}`);

  return {
    status: "ok",
    code: result.code,
    message: getDeleteJobUserMessage(result.code),
  };
}
