/**
 * Autenticación administrativa con Firebase Client SDK + Session Cookie del servidor.
 * No persiste tokens en localStorage/sessionStorage.
 */

"use client";

import { signInWithEmailAndPassword, signOut } from "firebase/auth";

import { getFirebaseClientAuth } from "@/lib/firebase/client";

const GENERIC_LOGIN_ERROR = "No se pudo iniciar sesión. Verificá los datos e intentá nuevamente.";

/**
 * Crea la Session Cookie administrativa enviando el ID Token al servidor.
 */
async function createServerSession(idToken: string): Promise<void> {
  const response = await fetch("/api/auth/session", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    credentials: "same-origin",
    body: JSON.stringify({ idToken }),
  });

  if (!response.ok) {
    throw new Error("SESSION_CREATE_FAILED");
  }
}

/**
 * Inicia sesión con email/contraseña y crea la Session Cookie del servidor.
 * Si falla la cookie, cierra la sesión del Client SDK.
 */
export async function signInWithFirebaseAndCreateSession(
  email: string,
  password: string,
): Promise<void> {
  const auth = getFirebaseClientAuth();

  try {
    const credential = await signInWithEmailAndPassword(auth, email, password);
    const idToken = await credential.user.getIdToken(true);
    await createServerSession(idToken);
  } catch {
    try {
      await signOut(auth);
    } catch {
      // Ignorar fallos de signOut en limpieza.
    }
    throw new Error(GENERIC_LOGIN_ERROR);
  }
}

/**
 * Cierra la Session Cookie del servidor y la sesión del Client SDK.
 * Intenta signOut aunque DELETE falle. No revoca refresh tokens.
 */
export async function signOutFirebaseAndClearSession(): Promise<void> {
  try {
    await fetch("/api/auth/session", {
      method: "DELETE",
      credentials: "same-origin",
    });
  } catch {
    // Continuar con signOut del cliente.
  }

  try {
    const auth = getFirebaseClientAuth();
    await signOut(auth);
  } catch {
    // La cookie pudo borrarse igual; no revelar detalles.
  }
}

export { GENERIC_LOGIN_ERROR };
