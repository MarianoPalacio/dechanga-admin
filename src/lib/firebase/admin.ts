/**
 * Inicialización diferida del Firebase Admin SDK.
 * Exclusivo del servidor: validación de tokens, claims, Firestore y Storage administrativos.
 * Nunca importar desde Client Components.
 */

import "server-only";

import { App, cert, getApps, initializeApp } from "firebase-admin/app";
import { Auth, getAuth } from "firebase-admin/auth";
import { Firestore, getFirestore } from "firebase-admin/firestore";
import { Storage, getStorage } from "firebase-admin/storage";

import {
  getServerEnv,
  hasFirebaseAdminConfig,
  normalizeFirebasePrivateKey,
} from "@/lib/env/server";
import { AppError } from "@/lib/errors/app-error";

/**
 * Crea o reutiliza la app Admin evitando múltiples instancias en hot reload.
 * No usa credenciales ficticias: exige configuración real al inicializar.
 */
export function getFirebaseAdminApp(): App {
  const existingApps = getApps();
  if (existingApps.length > 0) {
    return existingApps[0]!;
  }

  if (!hasFirebaseAdminConfig()) {
    throw new AppError(
      "Firebase Admin no está configurado. Definí FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL y FIREBASE_PRIVATE_KEY.",
      {
        code: "FIREBASE_ADMIN_NOT_CONFIGURED",
        statusCode: 500,
      },
    );
  }

  const env = getServerEnv();
  const privateKey = normalizeFirebasePrivateKey(env.FIREBASE_PRIVATE_KEY!);

  return initializeApp({
    credential: cert({
      projectId: env.FIREBASE_PROJECT_ID,
      clientEmail: env.FIREBASE_CLIENT_EMAIL,
      privateKey,
    }),
    projectId: env.FIREBASE_PROJECT_ID,
  });
}

/**
 * Auth administrativo (tokens y custom claims). Uso futuro.
 */
export function getFirebaseAdminAuth(): Auth {
  return getAuth(getFirebaseAdminApp());
}

/**
 * Firestore administrativo. Uso futuro: no leer ni escribir en esta etapa.
 */
export function getFirebaseAdminFirestore(): Firestore {
  return getFirestore(getFirebaseAdminApp());
}

/**
 * Storage administrativo. Uso futuro: no acceder en esta etapa.
 */
export function getFirebaseAdminStorage(): Storage {
  return getStorage(getFirebaseAdminApp());
}
