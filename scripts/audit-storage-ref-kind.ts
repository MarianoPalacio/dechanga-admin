/**
 * Clasifica el formato de paths de Storage sin imprimir el valor.
 */

import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

import { getFirebaseAdminFirestore } from "../src/lib/firebase/admin";
import { getServerEnv } from "../src/lib/env/server";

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

function classifyStorageRef(value: unknown): Record<string, string | number | boolean> {
  if (typeof value !== "string" || value.trim().length === 0) {
    return { kind: "empty_or_non_string" };
  }

  const trimmed = value.trim();
  let kind = "other_string";
  if (trimmed.startsWith("https://firebasestorage.googleapis.com/")) {
    kind = "https_firebase_storage";
  } else if (trimmed.startsWith("https://storage.googleapis.com/")) {
    kind = "https_gcs";
  } else if (trimmed.startsWith("gs://")) {
    kind = "gs_uri";
  } else if (trimmed.startsWith("users/")) {
    kind = "relative_users_path";
  } else if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
    kind = "https_other";
  }

  return {
    kind,
    len: trimmed.length,
    hasTokenQuery: trimmed.includes("token="),
    startsWithUsers: trimmed.startsWith("users/"),
  };
}

async function main(): Promise<void> {
  loadEnvFileIfPresent(".env.local");
  getServerEnv();
  const firestore = getFirebaseAdminFirestore();
  const snapshot = await firestore
    .collectionGroup("identity_verifications")
    .where("status", "==", "pending_review")
    .limit(2)
    .get();

  for (const doc of snapshot.docs) {
    const data = doc.data();
    console.log(
      JSON.stringify({
        dni_photo_path: classifyStorageRef(data.dni_photo_path),
        selfie_path: classifyStorageRef(data.selfie_path),
      }),
    );
  }
}

void main();
