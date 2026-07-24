/**
 * Prueba segura de Signed URL (solo reporta éxito/código, sin URL ni path).
 */

import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

import { getFirebaseAdminFirestore } from "../src/lib/firebase/admin";
import { getServerEnv } from "../src/lib/env/server";
import { createVerificationDocumentView } from "../src/features/verifications/services/create-verification-document-view";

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

async function main(): Promise<void> {
  loadEnvFileIfPresent(".env.local");
  getServerEnv();
  const firestore = getFirebaseAdminFirestore();
  const snapshot = await firestore
    .collectionGroup("identity_verifications")
    .where("status", "==", "pending_review")
    .limit(1)
    .get();

  if (snapshot.empty) {
    console.log("[signed-url-probe] no pending docs");
    return;
  }

  const data = snapshot.docs[0]!.data();
  const selfie = await createVerificationDocumentView("selfie", data.selfie_path);
  const front = await createVerificationDocumentView("dni_front", data.dni_photo_path);
  console.log("[signed-url-probe]", {
    selfieStatus: selfie.status,
    frontStatus: front.status,
    selfieHasUrl: selfie.status === "available",
    frontHasUrl: front.status === "available",
  });
}

void main();
