/**
 * Crea una fixture controlada para validar retención Gate 3.5.
 * No modifica usuarios existentes ajenos a este email de prueba.
 *
 * Uso: npm run retention:create-fixture
 */

import { Timestamp } from "firebase-admin/firestore";

import { encodeVerificationRouteId } from "../src/features/verifications/lib/verification-route-id";
import { getClientEnv } from "../src/lib/env/client";
import { getServerEnv } from "../src/lib/env/server";
import {
  getFirebaseAdminAuth,
  getFirebaseAdminFirestore,
  getFirebaseAdminStorage,
} from "../src/lib/firebase/admin";
import {
  RETENTION_FIXTURE_DNI_CONTENT,
  RETENTION_FIXTURE_DNI_OBJECT,
  RETENTION_FIXTURE_DISPLAY_NAME,
  RETENTION_FIXTURE_EMAIL,
  RETENTION_FIXTURE_MARKER,
  RETENTION_FIXTURE_SELFIE_CONTENT,
  RETENTION_FIXTURE_SELFIE_OBJECT,
  RETENTION_FIXTURE_VERIFICATION_ID,
  buildFirebaseDownloadUrl,
  createDownloadToken,
  daysAgoUtc,
  fixtureObjectPath,
  loadLocalEnvFiles,
} from "./lib/retention-fixture";

/**
 * Sube un archivo de texto mínimo y devuelve la download URL con token.
 */
async function uploadFixtureTextFile(params: {
  bucketName: string;
  objectPath: string;
  contents: string;
}): Promise<string> {
  const token = createDownloadToken();
  const file = getFirebaseAdminStorage().bucket(params.bucketName).file(params.objectPath);

  await file.save(Buffer.from(params.contents, "utf8"), {
    resumable: false,
    contentType: "text/plain; charset=utf-8",
    metadata: {
      metadata: {
        firebaseStorageDownloadTokens: token,
        retentionFixture: RETENTION_FIXTURE_MARKER,
      },
    },
  });

  return buildFirebaseDownloadUrl(params.bucketName, params.objectPath, token);
}

/**
 * Resuelve o crea el usuario Auth exclusivo de la fixture.
 */
async function resolveFixtureAuthUser(): Promise<{ uid: string; created: boolean }> {
  const auth = getFirebaseAdminAuth();

  try {
    const existing = await auth.getUserByEmail(RETENTION_FIXTURE_EMAIL);
    return { uid: existing.uid, created: false };
  } catch (error) {
    const code =
      typeof error === "object" && error !== null && "code" in error
        ? String((error as { code: unknown }).code)
        : "";
    if (code !== "auth/user-not-found") {
      throw error;
    }
  }

  const created = await auth.createUser({
    email: RETENTION_FIXTURE_EMAIL,
    displayName: RETENTION_FIXTURE_DISPLAY_NAME,
    emailVerified: true,
    disabled: false,
  });

  return { uid: created.uid, created: true };
}

/**
 * Punto de entrada: crea usuario, Storage y verificación de prueba si faltan.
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

  const firestore = getFirebaseAdminFirestore();
  const { uid, created: authCreated } = await resolveFixtureAuthUser();

  const verificationRef = firestore
    .collection("users")
    .doc(uid)
    .collection("identity_verifications")
    .doc(RETENTION_FIXTURE_VERIFICATION_ID);

  const existingVerification = await verificationRef.get();
  if (existingVerification.exists) {
    const routeId = encodeVerificationRouteId(uid, RETENTION_FIXTURE_VERIFICATION_ID);
    console.info("Fixture ya existía. No se modificó.");
    console.info("");
    console.info(`UID:\n${uid}`);
    console.info("");
    console.info(`Verification:\n${RETENTION_FIXTURE_VERIFICATION_ID}`);
    if (routeId) {
      console.info("");
      console.info(`Detalle:\n/verifications/${routeId}`);
    }
    console.info("");
    console.info("Para recrear: npm run retention:delete-fixture && npm run retention:create-fixture");
    return;
  }

  const dniPath = fixtureObjectPath(uid, RETENTION_FIXTURE_DNI_OBJECT);
  const selfiePath = fixtureObjectPath(uid, RETENTION_FIXTURE_SELFIE_OBJECT);

  const [dniPhotoPath, selfiePathUrl] = await Promise.all([
    uploadFixtureTextFile({
      bucketName,
      objectPath: dniPath,
      contents: RETENTION_FIXTURE_DNI_CONTENT,
    }),
    uploadFixtureTextFile({
      bucketName,
      objectPath: selfiePath,
      contents: RETENTION_FIXTURE_SELFIE_CONTENT,
    }),
  ]);

  const now = new Date();
  const reviewedAt = daysAgoUtc(4, now);
  const acceptedAt = daysAgoUtc(5, now);

  await firestore.collection("users").doc(uid).set(
    {
      email: RETENTION_FIXTURE_EMAIL,
      display_name: RETENTION_FIXTURE_DISPLAY_NAME,
      verified: true,
      retention_fixture: RETENTION_FIXTURE_MARKER,
    },
    { merge: true },
  );

  await verificationRef.set({
    uid,
    status: "approved",
    reviewed_at: Timestamp.fromDate(reviewedAt),
    reviewed_by: "fixture-admin",
    review_notes: "Fixture para pruebas de retención automática.",
    privacy_accepted: true,
    terms_accepted: true,
    privacy_accepted_at: Timestamp.fromDate(acceptedAt),
    terms_accepted_at: Timestamp.fromDate(acceptedAt),
    submitted_at: Timestamp.fromDate(acceptedAt),
    dni_number: "00000000",
    dni_photo_path: dniPhotoPath,
    selfie_path: selfiePathUrl,
    retention_fixture: RETENTION_FIXTURE_MARKER,
  });

  const routeId = encodeVerificationRouteId(uid, RETENTION_FIXTURE_VERIFICATION_ID);

  console.info("Fixture creada.");
  console.info("");
  console.info(`UID:\n${uid}`);
  console.info("");
  console.info(`Verification:\n${RETENTION_FIXTURE_VERIFICATION_ID}`);
  console.info("");
  console.info("Storage:");
  console.info(RETENTION_FIXTURE_DNI_OBJECT);
  console.info(RETENTION_FIXTURE_SELFIE_OBJECT);
  console.info("");
  console.info(`Auth user created: ${authCreated}`);
  if (routeId) {
    console.info(`Detalle:\n/verifications/${routeId}`);
  }
  console.info("");
  console.info("Validación sugerida (solo esta fixture):");
  console.info(`npm run retention:documents -- --dry-run --only-uid=${uid}`);
  console.info(`npm run retention:documents -- --execute --only-uid=${uid}`);
}

void main().catch((error: unknown) => {
  console.error("[retention-fixture] fatal", {
    name: error instanceof Error ? error.name : undefined,
    message: error instanceof Error ? error.message : "unknown",
  });
  process.exitCode = 1;
});
