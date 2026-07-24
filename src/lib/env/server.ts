/**
 * Validación de variables de entorno privadas (solo servidor).
 * Nunca importar este módulo desde Client Components.
 *
 * Reglas:
 * - Mock activo (solo fuera de production): Firebase y orígenes pueden faltar.
 * - Mock inactivo: Firebase cliente+servidor y AUTH_ALLOWED_ORIGINS son obligatorios.
 * - Production: mock prohibido.
 */

import "server-only";

import { z } from "zod";

import {
  requiredFirebaseAdminEnvNames,
  requiredFirebaseClientEnvNames,
} from "@/lib/env/firebase-env-names";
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
  AUTH_ALLOWED_ORIGINS: optionalConfiguredString,
  RETENTION_CRON_SECRET: optionalConfiguredString,
});

export type ServerEnv = z.infer<typeof serverEnvSchema> & {
  /** Orígenes parseados desde AUTH_ALLOWED_ORIGINS (coma-separados). */
  authAllowedOrigins: string[];
};

let cachedServerEnv: ServerEnv | undefined;

/**
 * Normaliza la private key reemplazando secuencias literales \\n por saltos reales.
 */
export function normalizeFirebasePrivateKey(privateKey: string): string {
  return privateKey.replace(/\\n/g, "\n");
}

/**
 * Parsea una lista de orígenes separados por coma.
 */
export function parseAuthAllowedOrigins(rawValue: string | undefined): string[] {
  if (!rawValue) {
    return [];
  }

  return rawValue
    .split(",")
    .map((origin) => origin.trim())
    .filter((origin) => origin.length > 0);
}

/**
 * Construye un error de configuración sin incluir valores sensibles.
 */
function missingConfigError(missingNames: string[]): AppError {
  return new AppError(
    `Configuración incompleta. Faltan variables de entorno: ${missingNames.join(", ")}.`,
    {
      code: "INCOMPLETE_AUTH_ENV",
      statusCode: 500,
    },
  );
}

/**
 * Cuando el mock está desactivado, exige Firebase (cliente+servidor) y orígenes.
 * No registra ni incluye valores de las variables.
 */
function assertFirebaseModeConfiguration(data: z.infer<typeof serverEnvSchema>): void {
  const missingNames: string[] = [];

  for (const name of requiredFirebaseAdminEnvNames) {
    if (!data[name]) {
      missingNames.push(name);
    }
  }

  const allowedOrigins = parseAuthAllowedOrigins(data.AUTH_ALLOWED_ORIGINS);
  if (allowedOrigins.length === 0) {
    missingNames.push("AUTH_ALLOWED_ORIGINS");
  }

  for (const name of requiredFirebaseClientEnvNames) {
    const value = process.env[name];
    if (!value || value.trim().length === 0) {
      missingNames.push(name);
    }
  }

  if (missingNames.length > 0) {
    throw missingConfigError(missingNames);
  }
}

/**
 * Lee y valida el esquema privado de entorno.
 * Aplica reglas mock vs Firebase sin filtrar secretos en el mensaje.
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
    AUTH_ALLOWED_ORIGINS: process.env.AUTH_ALLOWED_ORIGINS,
    RETENTION_CRON_SECRET: process.env.RETENTION_CRON_SECRET,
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

  const mockEnabled = parsed.data.NODE_ENV !== "production" && parsed.data.ADMIN_AUTH_MOCK_ENABLED;

  if (!mockEnabled) {
    assertFirebaseModeConfiguration(parsed.data);
  }

  cachedServerEnv = {
    ...parsed.data,
    authAllowedOrigins: parseAuthAllowedOrigins(parsed.data.AUTH_ALLOWED_ORIGINS),
  };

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
