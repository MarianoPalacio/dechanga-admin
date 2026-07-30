/**
 * CLI Gate 3.5: retención/eliminación de documentación sensible.
 * Por defecto dry-run. No imprime paths, tokens ni PII.
 *
 * Uso:
 *   npm run retention:documents -- --dry-run
 *   npm run retention:documents -- --dry-run --limit=20 --older-than-days=3
 *   npm run retention:documents -- --execute --limit=20 --max-documents=500
 *   npm run retention:documents -- --execute --only-uid=<fixtureUid>
 */

import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

import {
  DEFAULT_RETENTION_BATCH_LIMIT,
  DEFAULT_RETENTION_OLDER_THAN_DAYS,
  deleteExpiredVerificationDocuments,
  parseOlderThanDays,
} from "../src/features/verifications/services/delete-expired-verification-documents";

/**
 * Carga .env sin sobrescribir variables ya definidas.
 */
function loadEnvFileIfPresent(fileName: string): void {
  const filePath = resolve(process.cwd(), fileName);
  if (!existsSync(filePath)) {
    return;
  }

  for (const rawLine of readFileSync(filePath, "utf8").split("\n")) {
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

/**
 * Lee un flag --name o --name=value de argv.
 */
function readArg(argv: string[], name: string): string | boolean | undefined {
  const prefix = `--${name}`;
  for (let index = 0; index < argv.length; index += 1) {
    const current = argv[index]!;
    if (current === prefix) {
      const next = argv[index + 1];
      if (!next || next.startsWith("--")) {
        return true;
      }
      return next;
    }

    if (current.startsWith(`${prefix}=`)) {
      return current.slice(prefix.length + 1);
    }
  }

  return undefined;
}

/**
 * Punto de entrada CLI.
 */
async function main(): Promise<void> {
  loadEnvFileIfPresent(".env.local");
  loadEnvFileIfPresent(".env");

  const argv = process.argv.slice(2);
  const execute = readArg(argv, "execute") === true;
  const dryRunFlag = readArg(argv, "dry-run");
  const dryRun = execute ? false : dryRunFlag !== false;

  const limitRaw = readArg(argv, "limit");
  const maxDocsRaw = readArg(argv, "max-documents");
  const olderRaw = readArg(argv, "older-than-days");
  const onlyUidRaw = readArg(argv, "only-uid");

  const limit =
    typeof limitRaw === "string"
      ? Number.parseInt(limitRaw, 10)
      : DEFAULT_RETENTION_BATCH_LIMIT;
  const maxDocumentsPerRun =
    typeof maxDocsRaw === "string" ? Number.parseInt(maxDocsRaw, 10) : undefined;
  const olderThanDays =
    typeof olderRaw === "string"
      ? parseOlderThanDays(olderRaw, DEFAULT_RETENTION_OLDER_THAN_DAYS)
      : DEFAULT_RETENTION_OLDER_THAN_DAYS;
  const onlyUserId = typeof onlyUidRaw === "string" ? onlyUidRaw.trim() : undefined;

  if (!Number.isFinite(limit) || limit < 1) {
    console.error("[retention] invalid --limit");
    process.exitCode = 1;
    return;
  }

  if (
    maxDocumentsPerRun !== undefined &&
    (!Number.isFinite(maxDocumentsPerRun) || maxDocumentsPerRun < 1)
  ) {
    console.error("[retention] invalid --max-documents");
    process.exitCode = 1;
    return;
  }

  if (olderThanDays < 1) {
    console.error("[retention] --older-than-days must be >= 1");
    process.exitCode = 1;
    return;
  }

  if (onlyUidRaw !== undefined && (!onlyUserId || onlyUserId.length === 0)) {
    console.error("[retention] invalid --only-uid");
    process.exitCode = 1;
    return;
  }

  if (!dryRun) {
    console.info("[retention] EXECUTE mode: will delete Storage objects and update Firestore");
    if (!onlyUserId) {
      console.info(
        "[retention] warning: sin --only-uid se procesan candidatos paginados (reviewed_at vencido)",
      );
    }
  } else {
    console.info("[retention] DRY-RUN mode: no writes");
  }

  const summary = await deleteExpiredVerificationDocuments({
    dryRun,
    limit,
    maxDocumentsPerRun,
    olderThanDays,
    onlyUserId,
  });

  if (summary.hasMore) {
    console.info(
      "[retention] hasMore=true: quedan candidatos; volver a ejecutar o subir --max-documents",
    );
  }
  console.info("[retention] summary", summary);
}

void main().catch((error: unknown) => {
  console.error("[retention] fatal", {
    name: error instanceof Error ? error.name : undefined,
    message: error instanceof Error ? error.message : "unknown",
  });
  process.exitCode = 1;
});
