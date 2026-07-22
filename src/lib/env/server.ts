/**
 * Validación de variables de entorno privadas (solo servidor).
 * Nunca importar este módulo desde Client Components.
 */

import "server-only";

import { z } from "zod";

import { optionalConfiguredString } from "@/lib/env/normalize";
import { AppError } from "@/lib/errors/app-error";

const serverEnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  ADMIN_AUTH_MOCK_ENABLED: z
    .enum(["true", "false"])
    .default("false")
    .transform((value) => value === "true"),
  FIREBASE_PROJECT_ID: optionalConfiguredString,
  FIREBASE_CLIENT_EMAIL: optionalConfiguredString,
  FIREBASE_PRIVATE_KEY: optionalConfiguredString,
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;

let cachedServerEnv: ServerEnv | undefined;

/**
 * Normaliza la private key reemplazando secuencias literales \\n por saltos reales.
 */
export function normalizeFirebasePrivateKey(privateKey: string): string {
  return privateKey.replace(/\\n/g, "\n");
}

/**
 * Lee y valida el esquema privado de entorno.
 * Bloquea el modo mock si NODE_ENV es production.
 */
export function getServerEnv(): ServerEnv {
  if (cachedServerEnv) {
    return cachedServerEnv;
  }

  const parsed = serverEnvSchema.safeParse({
    NODE_ENV: process.env.NODE_ENV,
    ADMIN_AUTH_MOCK_ENABLED: process.env.ADMIN_AUTH_MOCK_ENABLED ?? "false",
    FIREBASE_PROJECT_ID: process.env.FIREBASE_PROJECT_ID,
    FIREBASE_CLIENT_EMAIL: process.env.FIREBASE_CLIENT_EMAIL,
    FIREBASE_PRIVATE_KEY: process.env.FIREBASE_PRIVATE_KEY,
  });

  if (!parsed.success) {
    throw new AppError("Variables de entorno de servidor inválidas.", {
      code: "INVALID_SERVER_ENV",
      statusCode: 500,
    });
  }

  if (parsed.data.NODE_ENV === "production" && parsed.data.ADMIN_AUTH_MOCK_ENABLED) {
    throw new AppError(
      "ADMIN_AUTH_MOCK_ENABLED no puede estar activo cuando NODE_ENV es production.",
      {
        code: "MOCK_AUTH_FORBIDDEN_IN_PRODUCTION",
        statusCode: 500,
      },
    );
  }

  cachedServerEnv = parsed.data;
  return cachedServerEnv;
}

/**
 * Indica si la autenticación mock está habilitada (solo fuera de producción).
 */
export function isMockAuthEnabled(): boolean {
  const env = getServerEnv();
  return env.NODE_ENV !== "production" && env.ADMIN_AUTH_MOCK_ENABLED;
}

/**
 * Indica si están presentes las credenciales privadas para Firebase Admin SDK.
 */
export function hasFirebaseAdminConfig(): boolean {
  const env = getServerEnv();

  return Boolean(env.FIREBASE_PROJECT_ID && env.FIREBASE_CLIENT_EMAIL && env.FIREBASE_PRIVATE_KEY);
}
