/**
 * Validación de variables de entorno públicas (prefijo NEXT_PUBLIC_).
 * Seguro de importar desde Client Components.
 *
 * La obligatoriedad plena de Firebase se exige desde el servidor cuando el mock
 * está desactivado (`getServerEnv`).
 */

import { z } from "zod";

import { requiredFirebaseClientEnvNames } from "@/lib/env/firebase-env-names";
import { optionalConfiguredString } from "@/lib/env/normalize";

export { requiredFirebaseClientEnvNames };

const clientEnvSchema = z.object({
  NEXT_PUBLIC_FIREBASE_API_KEY: optionalConfiguredString,
  NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: optionalConfiguredString,
  NEXT_PUBLIC_FIREBASE_PROJECT_ID: optionalConfiguredString,
  NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET: optionalConfiguredString,
  NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID: optionalConfiguredString,
  NEXT_PUBLIC_FIREBASE_APP_ID: optionalConfiguredString,
});

export type ClientEnv = z.infer<typeof clientEnvSchema>;

let cachedClientEnv: ClientEnv | undefined;

/**
 * Lee y valida el esquema público de entorno (valores vacíos → undefined).
 */
export function getClientEnv(): ClientEnv {
  if (cachedClientEnv) {
    return cachedClientEnv;
  }

  const parsed = clientEnvSchema.safeParse({
    NEXT_PUBLIC_FIREBASE_API_KEY: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
    NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
    NEXT_PUBLIC_FIREBASE_PROJECT_ID: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
    NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
    NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
    NEXT_PUBLIC_FIREBASE_APP_ID: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
  });

  if (!parsed.success) {
    throw new Error("Variables de entorno públicas inválidas.");
  }

  cachedClientEnv = parsed.data;
  return cachedClientEnv;
}

/**
 * Indica si todas las variables públicas de Firebase están presentes.
 */
export function hasFirebaseClientConfig(): boolean {
  const env = getClientEnv();

  return Boolean(
    env.NEXT_PUBLIC_FIREBASE_API_KEY &&
    env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN &&
    env.NEXT_PUBLIC_FIREBASE_PROJECT_ID &&
    env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET &&
    env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID &&
    env.NEXT_PUBLIC_FIREBASE_APP_ID,
  );
}
