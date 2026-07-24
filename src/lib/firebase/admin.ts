/**
 * Inicialización diferida del Firebase Admin SDK.
 * Exclusivo del servidor (Node.js): tokens, claims y ops administrativas futuras.
 * Nunca importar desde Client Components ni runtime Edge.
 *
 * Las Route Handlers que usen este módulo en Gate 2.3+ deben declarar:
 *   export const runtime = "nodejs";
 *
 * Gate 2.3+: Auth para Session Cookies.
 * Gate 3.1+: Firestore Admin (solo lectura de verificaciones).
 * Gate 3.2+: Storage Admin (Signed URLs temporales de documentos).
 */

import "server-only";

import { App, cert, getApps, initializeApp } from "firebase-admin/app";
import { Auth, getAuth } from "firebase-admin/auth";
import { Firestore, getFirestore } from "firebase-admin/firestore";
import { Storage, getStorage } from "firebase-admin/storage";

import { getClientEnv } from "@/lib/env/client";
import {
  getServerEnv,
  hasFirebaseAdminConfig,
  normalizeFirebasePrivateKey,
} from "@/lib/env/server";
import { AppError } from "@/lib/errors/app-error";

/**
 * Crea o reutiliza la app Admin evitando múltiples instancias en hot reload.
 * Solo se ejecuta al invocar esta función. Sin credenciales ficticias ni logs de secretos.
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
  const storageBucket = getClientEnv().NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET;

  return initializeApp({
    credential: cert({
      projectId: env.FIREBASE_PROJECT_ID,
      clientEmail: env.FIREBASE_CLIENT_EMAIL,
      privateKey,
    }),
    projectId: env.FIREBASE_PROJECT_ID,
    ...(storageBucket ? { storageBucket } : {}),
  });
}

/**
 * Auth administrativo (tokens y custom claims). Uso desde Gate 2.3.
 */
export function getFirebaseAdminAuth(): Auth {
  return getAuth(getFirebaseAdminApp());
}

/**
 * Firestore administrativo (Node.js). Gate 3.1: lectura de identity_verifications.
 */
export function getFirebaseAdminFirestore(): Firestore {
  return getFirestore(getFirebaseAdminApp());
}

/**
 * Storage administrativo (Node.js). Gate 3.2: Signed URLs de lectura corta.
 */
export function getFirebaseAdminStorage(): Storage {
  return getStorage(getFirebaseAdminApp());
}
