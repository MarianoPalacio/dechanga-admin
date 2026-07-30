/**
 * Endpoint interno de retención (cron). Requiere secreto RETENTION_CRON_SECRET.
 * POST only. Sin datos sensibles en la respuesta.
 */

import { timingSafeEqual } from "node:crypto";

import { NextRequest, NextResponse } from "next/server";
import { unstable_noStore as noStore } from "next/cache";

import { deleteExpiredVerificationDocuments } from "@/features/verifications/services/delete-expired-verification-documents";
import { getServerEnv, hasFirebaseAdminConfig } from "@/lib/env/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Compara secretos en tiempo constante.
 */
function secretsMatch(provided: string, expected: string): boolean {
  const left = Buffer.from(provided);
  const right = Buffer.from(expected);
  if (left.length !== right.length) {
    return false;
  }

  return timingSafeEqual(left, right);
}

/**
 * Ejecuta un lote de retención autenticado por secreto de cron.
 */
export async function POST(request: NextRequest): Promise<NextResponse> {
  noStore();

  const expectedSecret = getServerEnv().RETENTION_CRON_SECRET?.trim();

  if (!expectedSecret) {
    return NextResponse.json({ status: "error", code: "CRON_NOT_CONFIGURED" }, { status: 503 });
  }

  if (!hasFirebaseAdminConfig()) {
    return NextResponse.json({ status: "error", code: "FIREBASE_NOT_CONFIGURED" }, { status: 503 });
  }

  const provided =
    request.headers.get("x-retention-cron-secret")?.trim() ??
    request.headers.get("authorization")?.replace(/^Bearer\s+/i, "").trim() ??
    "";

  if (!provided || !secretsMatch(provided, expectedSecret)) {
    return NextResponse.json({ status: "error", code: "UNAUTHORIZED" }, { status: 401 });
  }

  let dryRun = false;
  let limit = 50;
  try {
    const body = (await request.json()) as { dryRun?: unknown; limit?: unknown };
    dryRun = body.dryRun === true;
    if (typeof body.limit === "number" && Number.isInteger(body.limit) && body.limit >= 1) {
      limit = Math.min(body.limit, 100);
    }
  } catch {
    // Body vacío permitido.
  }

  const summary = await deleteExpiredVerificationDocuments({
    dryRun,
    limit,
    olderThanDays: 3,
  });

  return NextResponse.json({
    status: "ok",
    dryRun: summary.dryRun,
    evaluated: summary.evaluated,
    eligible: summary.eligible,
    processed: summary.processed,
    markedDeleted: summary.markedDeleted,
    skipped: summary.skipped,
    errors: summary.errors,
    pagesFetched: summary.pagesFetched,
    hasMore: summary.hasMore,
  });
}
