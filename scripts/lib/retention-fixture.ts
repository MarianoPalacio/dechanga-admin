/**
 * Constantes y helpers compartidos para la fixture controlada de retención (Gate 3.5).
 * Solo toca el usuario/archivos de esta fixture. No usa datos reales de producción.
 */

import { randomUUID } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

/** Email único del usuario Auth/Firestore de prueba. */
export const RETENTION_FIXTURE_EMAIL = "retention-fixture@example.com";

/** Nombre visible en el panel. */
export const RETENTION_FIXTURE_DISPLAY_NAME = "Retention Fixture";

/** Id fijo del documento identity_verifications de la fixture. */
export const RETENTION_FIXTURE_VERIFICATION_ID = "retention_fixture";

/** Marca en Firestore para no confundir con datos reales. */
export const RETENTION_FIXTURE_MARKER = "retention_gate_35";

/** Objetos Storage de la fixture (texto mínimo, no imágenes). */
export const RETENTION_FIXTURE_DNI_OBJECT = "fixture-dni.txt";
export const RETENTION_FIXTURE_SELFIE_OBJECT = "fixture-selfie.txt";

export const RETENTION_FIXTURE_DNI_CONTENT = "TEST DNI";
export const RETENTION_FIXTURE_SELFIE_CONTENT = "TEST SELFIE";

/**
 * Carga un archivo .env sin sobrescribir variables ya definidas.
 */
export function loadEnvFileIfPresent(fileName: string): void {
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
 * Carga .env.local y .env para scripts administrativos locales.
 */
export function loadLocalEnvFiles(): void {
  loadEnvFileIfPresent(".env.local");
  loadEnvFileIfPresent(".env");
}

/**
 * Path Storage bajo el uid de la fixture.
 */
export function fixtureObjectPath(userId: string, fileName: string): string {
  return `users/${userId}/${fileName}`;
}

/**
 * Construye una Firebase download URL con token (formato real del sistema).
 */
export function buildFirebaseDownloadUrl(
  bucket: string,
  objectPath: string,
  downloadToken: string,
): string {
  const encodedPath = encodeURIComponent(objectPath);
  return `https://firebasestorage.googleapis.com/v0/b/${bucket}/o/${encodedPath}?alt=media&token=${downloadToken}`;
}

/**
 * Genera un token de descarga estilo Firebase Storage.
 */
export function createDownloadToken(): string {
  return randomUUID();
}

/**
 * Fecha UTC de hace N días (para reviewed_at elegible).
 */
export function daysAgoUtc(days: number, now = new Date()): Date {
  const result = new Date(now.getTime());
  result.setUTCDate(result.getUTCDate() - days);
  return result;
}
