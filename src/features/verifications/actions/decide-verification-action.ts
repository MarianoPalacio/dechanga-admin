/**
 * Server Action: aprobar o rechazar una verificación pendiente.
 * Valida sesión admin, input Zod y revalida rutas. Sin writes desde el cliente.
 */

"use server";

import { revalidatePath } from "next/cache";

import {
  getVerificationDecisionUserMessage,
  successCodeForDecision,
  verificationDecisionInputSchema,
} from "@/features/verifications/schemas/verification-decision";
import { decideVerification } from "@/features/verifications/services/decide-verification";
import { getAdminSession } from "@/lib/auth/session";

export type DecideVerificationActionResult = {
  status: "ok" | "error";
  code: string;
  message: string;
};

/**
 * Decide una verificación a partir de un payload acotado (routeId, decision, notes).
 */
export async function decideVerificationAction(rawInput: unknown): Promise<DecideVerificationActionResult> {
  const session = await getAdminSession();
  if (!session || !session.isAdmin) {
    return {
      status: "error",
      code: "PERMISSION_DENIED",
      message: getVerificationDecisionUserMessage("PERMISSION_DENIED"),
    };
  }

  const parsed = verificationDecisionInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    const notesIssue = parsed.error.issues.find((issue) => issue.path[0] === "notes");
    const code =
      notesIssue?.message.includes("motivo") || notesIssue?.message.includes("obligatorio")
        ? "NOTES_REQUIRED"
        : "INVALID_DECISION";

    return {
      status: "error",
      code,
      message: getVerificationDecisionUserMessage(code),
    };
  }

  const result = await decideVerification({
    routeId: parsed.data.routeId,
    decision: parsed.data.decision,
    notes: parsed.data.notes,
    session,
  });

  if (result.status === "error") {
    return {
      status: "error",
      code: result.code,
      message: getVerificationDecisionUserMessage(result.code, parsed.data.decision),
    };
  }

  revalidatePath("/verifications");
  revalidatePath(`/verifications/${parsed.data.routeId}`);

  const successCode = successCodeForDecision(result.decision);
  return {
    status: "ok",
    code: successCode,
    message: getVerificationDecisionUserMessage(successCode, result.decision),
  };
}
