/**
 * Elimina únicamente la fixture de retención Gate 3.5.
 * Nunca toca otros usuarios, verificaciones ni objetos Storage.
 *
 * Uso: npm run retention:delete-fixture
 */

import {
  getFirebaseAdminAuth,
  getFirebaseAdminFirestore,
  getFirebaseAdminStorage,
} from "../src/lib/firebase/admin";
import { getClientEnv } from "../src/lib/env/client";
import { getServerEnv } from "../src/lib/env/server";
import {
  RETENTION_FIXTURE_DNI_OBJECT,
  RETENTION_FIXTURE_EMAIL,
  RETENTION_FIXTURE_MARKER,
  RETENTION_FIXTURE_SELFIE_OBJECT,
  RETENTION_FIXTURE_VERIFICATION_ID,
  fixtureObjectPath,
  loadLocalEnvFiles,
} from "./lib/retention-fixture";

/**
 * Borra un objeto Storage si existe; ignora not-found.
 */
async function deleteFixtureObjectIfPresent(
  bucketName: string,
  objectPath: string,
): Promise<"deleted" | "already_gone" | "error"> {
  try {
    const file = getFirebaseAdminStorage().bucket(bucketName).file(objectPath);
    const [exists] = await file.exists();
    if (!exists) {
      return "already_gone";
    }
    await file.delete();
    return "deleted";
  } catch (error) {
    const code =
      typeof error === "object" && error !== null && "code" in error
        ? String((error as { code: unknown }).code)
        : "";
    if (code === "404" || code.toLowerCase().includes("notfound")) {
      return "already_gone";
    }
    console.error("[retention-fixture] storage delete failed", { code: code || undefined });
    return "error";
  }
}

/**
 * Punto de entrada: limpia Auth, Firestore y Storage de la fixture.
 */
async function main(): Promise<void> {
  loadLocalEnvFiles();
  getServerEnv();

  const bucketName = getClientEnv().NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET;
  if (!bucketName) {
    console.error("[retention-fixture] NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET missing");
    process.exitCode = 1;
    return;
  }

  const auth = getFirebaseAdminAuth();
  const firestore = getFirebaseAdminFirestore();

  let uid: string | null = null;
  try {
    const user = await auth.getUserByEmail(RETENTION_FIXTURE_EMAIL);
    uid = user.uid;
  } catch (error) {
    const code =
      typeof error === "object" && error !== null && "code" in error
        ? String((error as { code: unknown }).code)
        : "";
    if (code !== "auth/user-not-found") {
      throw error;
    }
  }

  if (!uid) {
    console.info("Fixture no encontrada (Auth). Nada que borrar.");
    return;
  }

  const userRef = firestore.collection("users").doc(uid);
  const verificationRef = userRef
    .collection("identity_verifications")
    .doc(RETENTION_FIXTURE_VERIFICATION_ID);

  const verificationSnap = await verificationRef.get();
  if (verificationSnap.exists) {
    const data = verificationSnap.data() as Record<string, unknown>;
    if (data.retention_fixture !== RETENTION_FIXTURE_MARKER) {
      console.error(
        "[retention-fixture] verification id exists but marker mismatch; aborting for safety",
      );
      process.exitCode = 1;
      return;
    }
    await verificationRef.delete();
    console.info("Verification fixture eliminada.");
  } else {
    console.info("Verification fixture ausente.");
  }

  const dniResult = await deleteFixtureObjectIfPresent(
    bucketName,
    fixtureObjectPath(uid, RETENTION_FIXTURE_DNI_OBJECT),
  );
  const selfieResult = await deleteFixtureObjectIfPresent(
    bucketName,
    fixtureObjectPath(uid, RETENTION_FIXTURE_SELFIE_OBJECT),
  );
  console.info("Storage fixture:", {
    dni: dniResult,
    selfie: selfieResult,
  });

  const userSnap = await userRef.get();
  if (userSnap.exists) {
    const userData = userSnap.data() as Record<string, unknown>;
    if (userData.retention_fixture !== RETENTION_FIXTURE_MARKER) {
      console.error(
        "[retention-fixture] users doc exists but marker mismatch; no se borra el usuario Firestore",
      );
      process.exitCode = 1;
      return;
    }
    await userRef.delete();
    console.info("Usuario Firestore fixture eliminado.");
  }

  await auth.deleteUser(uid);
  console.info("Usuario Auth fixture eliminado.");
  console.info("");
  console.info("Limpieza de fixture completada.");
}

void main().catch((error: unknown) => {
  console.error("[retention-fixture] fatal", {
    name: error instanceof Error ? error.name : undefined,
    message: error instanceof Error ? error.message : "unknown",
  });
  process.exitCode = 1;
});
