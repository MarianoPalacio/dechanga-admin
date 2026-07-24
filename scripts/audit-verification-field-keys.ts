/**
 * Auditoría segura Gate 3.2: lista SOLO nombres de campos (sin valores)
 * de una verificación pending_review y del user asociado.
 *
 * Uso:
 *   npx tsx --import ./scripts/shims/register-server-only.mjs scripts/audit-verification-field-keys.ts
 */

import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

import { FieldPath } from "firebase-admin/firestore";

import { PENDING_VERIFICATION_STATUS } from "../src/features/verifications/types/verification";
import { getFirebaseAdminFirestore } from "../src/lib/firebase/admin";
import { getServerEnv } from "../src/lib/env/server";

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
 * Resume el tipo de un valor sin exponer contenido sensible.
 */
function summarizeValueType(value: unknown): string {
  if (value === null) {
    return "null";
  }
  if (value === undefined) {
    return "undefined";
  }
  if (typeof value === "string") {
    return `string(len=${value.length})`;
  }
  if (typeof value === "number" || typeof value === "boolean") {
    return typeof value;
  }
  if (typeof value === "object" && value !== null && "toDate" in value) {
    return "Timestamp-like";
  }
  if (Array.isArray(value)) {
    return `array(len=${value.length})`;
  }
  if (typeof value === "object") {
    return `object(keys=${Object.keys(value as object).sort().join("|")})`;
  }
  return typeof value;
}

/**
 * Audita claves de un documento pending_review.
 */
async function main(): Promise<void> {
  loadEnvFileIfPresent(".env.local");
  loadEnvFileIfPresent(".env");
  getServerEnv();

  const firestore = getFirebaseAdminFirestore();
  const snapshot = await firestore
    .collectionGroup("identity_verifications")
    .where("status", "==", PENDING_VERIFICATION_STATUS)
    .limit(3)
    .get();

  console.log("[audit] pending docs sampled:", snapshot.size);

  for (const doc of snapshot.docs) {
    const data = doc.data() as Record<string, unknown>;
    const parentPath = doc.ref.parent.parent?.path ?? "(none)";
    const uidFromPath = doc.ref.parent.parent?.id ?? null;

    console.log("[audit] verification path depth ok:", parentPath.startsWith("users/"));
    console.log("[audit] verification id length:", doc.id.length);
    console.log("[audit] verification keys:", Object.keys(data).sort());
    console.log(
      "[audit] verification value shapes:",
      Object.fromEntries(
        Object.keys(data)
          .sort()
          .map((key) => [key, summarizeValueType(data[key])]),
      ),
    );

    const uid =
      typeof data.uid === "string"
        ? data.uid
        : typeof data.user_id === "string"
          ? data.user_id
          : uidFromPath;

    if (!uid) {
      console.log("[audit] user: no uid");
      continue;
    }

    const userSnap = await firestore.collection("users").doc(uid).get();
    if (!userSnap.exists) {
      console.log("[audit] user exists: false");
      continue;
    }

    const userData = userSnap.data() as Record<string, unknown>;
    console.log("[audit] user keys:", Object.keys(userData).sort());
    console.log(
      "[audit] user value shapes:",
      Object.fromEntries(
        Object.keys(userData)
          .sort()
          .map((key) => [key, summarizeValueType(userData[key])]),
      ),
    );
  }

  // Probe: documentId equality on collection group with short id (expect fail / empty).
  if (!snapshot.empty) {
    const sampleId = snapshot.docs[0]!.id;
    try {
      const byShortId = await firestore
        .collectionGroup("identity_verifications")
        .where(FieldPath.documentId(), "==", sampleId)
        .limit(1)
        .get();
      console.log("[audit] collectionGroup documentId==shortId size:", byShortId.size);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      console.log("[audit] collectionGroup documentId==shortId error:", message.slice(0, 200));
    }
  }
}

void main();
