/**
 * Sesión administrativa basada en Firebase Session Cookies.
 * Usa Admin SDK en Node.js: verifyIdToken, createSessionCookie, verifySessionCookie.
 * No registra tokens, cookies, claims ni claves privadas.
 */

import "server-only";

import { cookies } from "next/headers";

import {
  authSessionConfig,
  getAuthSessionCookieName,
  shouldUseSecureAuthCookie,
} from "@/config/auth";
import { AdminSession } from "@/lib/auth/types";
import { getFirebaseAdminAuth } from "@/lib/firebase/admin";
import { AppError } from "@/lib/errors/app-error";

type SessionCookieOptions = {
  httpOnly: true;
  sameSite: "lax";
  path: "/";
  secure: boolean;
  maxAge: number;
};

/**
 * Opciones de la cookie de sesión Firebase (sin valor).
 */
export function getFirebaseSessionCookieOptions(): SessionCookieOptions {
  return {
    httpOnly: authSessionConfig.cookieAttributes.httpOnly,
    sameSite: authSessionConfig.cookieAttributes.sameSite,
    path: authSessionConfig.cookieAttributes.path,
    secure: shouldUseSecureAuthCookie(),
    maxAge: authSessionConfig.maxAgeSeconds,
  };
}

/**
 * Lee un custom claim sin asumir campos tipados en DecodedIdToken.
 */
function readCustomClaim(decoded: object, claimName: string): unknown {
  if (Object.prototype.hasOwnProperty.call(decoded, claimName)) {
    return Reflect.get(decoded, claimName);
  }

  return undefined;
}

/**
 * Indica si el claim admin está presente y es estrictamente true.
 */
function hasAdminClaim(decoded: object): boolean {
  return readCustomClaim(decoded, "admin") === true;
}

/** Holgura máxima (segundos) por diferencia de reloj hacia el futuro. */
const AUTH_TIME_CLOCK_SKEW_SECONDS = 60;

/**
 * Comprueba que la autenticación sea reciente (auth_time ≤ 5 minutos).
 * Trabaja en segundos Unix. Tolera hasta 60 s de skew futuro.
 */
function assertRecentAuthentication(authTime: unknown): void {
  if (typeof authTime !== "number" || !Number.isFinite(authTime)) {
    throw new AppError("La autenticación no es suficientemente reciente.", {
      code: "AUTH_TIME_INVALID",
      statusCode: 401,
    });
  }

  const nowSeconds = Math.floor(Date.now() / 1000);
  const ageSeconds = nowSeconds - authTime;

  // Más de 60 s en el futuro → timestamp anómalo (fuera de la tolerancia de reloj).
  if (ageSeconds < -AUTH_TIME_CLOCK_SKEW_SECONDS) {
    throw new AppError("La autenticación no es suficientemente reciente.", {
      code: "AUTH_TIME_IN_FUTURE",
      statusCode: 401,
    });
  }

  // Antigüedad mayor a 5 minutos (300 s).
  if (ageSeconds > authSessionConfig.maxAuthAgeSeconds) {
    throw new AppError("La autenticación no es suficientemente reciente.", {
      code: "AUTH_TIME_TOO_OLD",
      statusCode: 401,
    });
  }
}

/**
 * Mapea fallos de Firebase Auth a errores operativos sin filtrar datos sensibles.
 */
function toAuthAppError(error: unknown, fallbackMessage: string): AppError {
  if (error instanceof AppError) {
    return error;
  }

  const code =
    typeof error === "object" && error !== null && "code" in error && typeof error.code === "string"
      ? error.code
      : undefined;

  if (
    code === "auth/id-token-expired" ||
    code === "auth/session-cookie-expired" ||
    code === "auth/argument-error" ||
    code === "auth/invalid-id-token" ||
    code === "auth/session-cookie-revoked" ||
    code === "auth/invalid-session-cookie"
  ) {
    return new AppError("Sesión o token inválido.", {
      code: "INVALID_AUTH_CREDENTIAL",
      statusCode: 401,
      cause: error,
    });
  }

  return new AppError(fallbackMessage, {
    code: "AUTH_OPERATION_FAILED",
    statusCode: 500,
    cause: error,
  });
}

/**
 * Crea una Firebase Session Cookie a partir de un ID Token válido.
 * Exige admin===true y auth_time reciente. No devuelve el token.
 */
export async function createSession(idToken: string): Promise<AdminSession> {
  const auth = getFirebaseAdminAuth();

  let decoded;
  try {
    decoded = await auth.verifyIdToken(idToken);
  } catch (error) {
    throw toAuthAppError(error, "No se pudo verificar el token de autenticación.");
  }

  if (!hasAdminClaim(decoded)) {
    throw new AppError("No tenés permisos de administrador.", {
      code: "ADMIN_CLAIM_REQUIRED",
      statusCode: 403,
    });
  }

  assertRecentAuthentication(decoded.auth_time);

  let sessionCookie: string;
  try {
    sessionCookie = await auth.createSessionCookie(idToken, {
      expiresIn: authSessionConfig.expiresInMilliseconds,
    });
  } catch (error) {
    throw toAuthAppError(error, "No se pudo crear la sesión administrativa.");
  }

  const cookieStore = await cookies();
  cookieStore.set(getAuthSessionCookieName(), sessionCookie, getFirebaseSessionCookieOptions());

  return {
    mode: "firebase",
    email: decoded.email ?? "",
    displayName: decoded.name ?? decoded.email ?? "Administrador",
    uid: decoded.uid,
    isAdmin: true,
  };
}

/**
 * Verifica la Session Cookie actual y construye AdminSession.
 * checkRevoked=false en el camino normal (revocación fuerte solo en incidentes).
 */
export async function verifySession(): Promise<AdminSession | null> {
  const cookieStore = await cookies();
  const sessionCookie = cookieStore.get(getAuthSessionCookieName())?.value;

  if (!sessionCookie) {
    return null;
  }

  const auth = getFirebaseAdminAuth();

  try {
    const decoded = await auth.verifySessionCookie(sessionCookie, false);

    if (!hasAdminClaim(decoded)) {
      await clearSession();
      return null;
    }

    return {
      mode: "firebase",
      email: decoded.email ?? "",
      displayName: decoded.name ?? decoded.email ?? "Administrador",
      uid: decoded.uid,
      isAdmin: true,
    };
  } catch {
    await clearSession();
    return null;
  }
}

/**
 * Elimina únicamente la Firebase Session Cookie.
 * No revoca refresh tokens.
 */
export async function clearSession(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(getAuthSessionCookieName(), "", {
    ...getFirebaseSessionCookieOptions(),
    maxAge: 0,
  });
}
