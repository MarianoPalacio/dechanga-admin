/**
 * Inicialización diferida del Firebase Client SDK.
 * Solo para uso en el navegador: Auth, tokens y operaciones explícitamente permitidas.
 * No incluye credenciales privadas ni Service Accounts.
 * No ejecuta sign-in ni llamadas de red por el solo hecho de importar este módulo.
 */

import { FirebaseApp, getApp, getApps, initializeApp } from "firebase/app";
import { Auth, getAuth } from "firebase/auth";

import { getClientEnv, hasFirebaseClientConfig } from "@/lib/env/client";
import { AppError } from "@/lib/errors/app-error";

/**
 * Crea o reutiliza la app Firebase del cliente.
 * Solo se ejecuta al llamar esta función (no en build por importación).
 * Falla de forma controlada si faltan variables públicas (sin loguear valores).
 */
export function getFirebaseClientApp(): FirebaseApp {
  if (getApps().length > 0) {
    return getApp();
  }

  if (!hasFirebaseClientConfig()) {
    throw new AppError(
      "Firebase Client no está configurado. Definí las variables NEXT_PUBLIC_FIREBASE_*.",
      {
        code: "FIREBASE_CLIENT_NOT_CONFIGURED",
        statusCode: 500,
      },
    );
  }

  const env = getClientEnv();

  return initializeApp({
    apiKey: env.NEXT_PUBLIC_FIREBASE_API_KEY,
    authDomain: env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
    projectId: env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
    storageBucket: env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
    messagingSenderId: env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
    appId: env.NEXT_PUBLIC_FIREBASE_APP_ID,
  });
}

/**
 * Obtiene la instancia de Auth del cliente (inicialización diferida).
 */
export function getFirebaseClientAuth(): Auth {
  return getAuth(getFirebaseClientApp());
}
