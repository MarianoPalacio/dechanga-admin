/**
 * Diagnóstico puntual Gate 3.1: ejecuta la consulta de collectionGroup
 * y reporta error seguro (sin documentos ni PII).
 *
 * Uso:
 *   npx tsx --import ./scripts/shims/register-server-only.mjs scripts/diagnose-verifications-query.ts
 */

import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

import { getApps } from "firebase-admin/app";

import { PENDING_VERIFICATION_STATUS } from "../src/features/verifications/types/verification";
import { PENDING_VERIFICATIONS_QUERY_LIMIT } from "../src/features/verifications/services/list-pending-verifications";
import { getFirebaseAdminApp, getFirebaseAdminFirestore } from "../src/lib/firebase/admin";
import { getServerEnv } from "../src/lib/env/server";

/**
 * Carga un archivo .env sin sobrescribir variables ya definidas.
 */
function loadEnvFileIfPresent(fileName: string): void {
  const filePath = resolve(process.cwd(), fileName);
  if (!existsSync(filePath)) {
    return;
  }

  const fileContent = readFileSync(filePath, "utf8");
  for (const rawLine of fileContent.split("\n")) {
    const line = rawLine.trim();
    if (line.length === 0 || line.startsWith("#")) {
      continue;
    }

    const separatorIndex = line.indexOf("=");
    if (separatorIndex <= 0) {
      continue;
    }

    const key = line.slice(0, separatorIndex).trim();
    let value = line.slice(separatorIndex + 1).trim();

    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }

    if (process.env[key] === undefined) {
      process.env[key] = value;
    }
  }
}

type SafeErrorReport = {
  stage: string;
  isError: boolean;
  name?: string;
  message: string;
  code?: string;
  constructor: string;
  keys: string[];
};

/**
 * Arma un reporte de error sin datos sensibles.
 */
function toSafeErrorReport(stage: string, error: unknown): SafeErrorReport {
  const isError = error instanceof Error;
  const code =
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (typeof (error as { code: unknown }).code === "string" ||
      typeof (error as { code: unknown }).code === "number")
      ? String((error as { code: string | number }).code)
      : undefined;

  return {
    stage,
    isError,
    name: isError ? error.name : undefined,
    message: isError ? error.message : String(error),
    code,
    constructor:
      typeof error === "object" && error !== null
        ? (error.constructor?.name ?? "object")
        : typeof error,
    keys: typeof error === "object" && error !== null ? Object.keys(error) : [],
  };
}

/**
 * Ejecuta la misma consulta que el listado y corta antes del enrich.
 */
async function main(): Promise<void> {
  loadEnvFileIfPresent(".env.local");
  loadEnvFileIfPresent(".env");

  let stage = "init_env";

  try {
    const env = getServerEnv();
    const projectId = env.FIREBASE_PROJECT_ID;
    console.log("[diagnose] env projectId present:", Boolean(projectId));
    console.log("[diagnose] env projectId value:", projectId ?? "(missing)");
    console.log("[diagnose] pending status filter:", PENDING_VERIFICATION_STATUS);

    stage = "init_firestore";
    const app = getFirebaseAdminApp();
    const firestore = getFirebaseAdminFirestore();
    const databaseId =
      typeof (firestore as { databaseId?: string }).databaseId === "string"
        ? (firestore as { databaseId: string }).databaseId
        : "(unknown)";

    console.log("[diagnose] admin apps count:", getApps().length);
    console.log("[diagnose] app.options.projectId:", app.options.projectId ?? "(none)");
    console.log("[diagnose] firestore.databaseId:", databaseId);

    stage = "query_identity_verifications";
    const snapshot = await firestore
      .collectionGroup("identity_verifications")
      .where("status", "==", PENDING_VERIFICATION_STATUS)
      .limit(PENDING_VERIFICATIONS_QUERY_LIMIT)
      .get();

    console.log("[diagnose] query ok");
    console.log("[diagnose] docs count:", snapshot.size);
    console.log("[diagnose] empty:", snapshot.empty);
  } catch (error) {
    const report = toSafeErrorReport(stage, error);
    console.error("[diagnose] failed", report);
    if (error instanceof Error && error.stack) {
      console.error("[diagnose] stack:", error.stack);
    }
    process.exitCode = 1;
  }
}

void main();
