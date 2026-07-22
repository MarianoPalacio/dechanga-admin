/**
 * Gestión de sesión administrativa del lado servidor.
 * Hoy solo soporta sesión mock con cookie HTTP-only.
 * Diseñado para reemplazarse por sesión basada en Firebase Auth + Admin SDK.
 */

import "server-only";

import { cookies } from "next/headers";

import { appConfig } from "@/config/app";
import { AdminSession } from "@/lib/auth/types";
import { isMockAuthEnabled } from "@/lib/env/server";
import { AppError } from "@/lib/errors/app-error";

const mockSessionSchemaVersion = 1;

type MockSessionCookiePayload = {
  version: number;
  mode: "mock";
  email: string;
  displayName: string;
  isAdmin: true;
  createdAt: string;
};

/**
 * Construye las opciones de la cookie mock.
 * secure solo en production; el mock está bloqueado allí de todos modos.
 */
function getMockCookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    path: "/",
    secure: process.env.NODE_ENV === "production",
    maxAge: appConfig.mockSessionMaxAgeSeconds,
  };
}

/**
 * Serializa la sesión mock para la cookie (sin contraseñas ni secretos).
 */
function serializeMockSession(session: MockSessionCookiePayload): string {
  return Buffer.from(JSON.stringify(session), "utf8").toString("base64url");
}

/**
 * Deserializa y valida la cookie mock.
 */
function deserializeMockSession(rawValue: string): MockSessionCookiePayload | null {
  try {
    const parsed = JSON.parse(
      Buffer.from(rawValue, "base64url").toString("utf8"),
    ) as Partial<MockSessionCookiePayload>;

    if (
      parsed.version !== mockSessionSchemaVersion ||
      parsed.mode !== "mock" ||
      typeof parsed.email !== "string" ||
      typeof parsed.displayName !== "string" ||
      parsed.isAdmin !== true ||
      typeof parsed.createdAt !== "string"
    ) {
      return null;
    }

    return parsed as MockSessionCookiePayload;
  } catch {
    return null;
  }
}

/**
 * Crea una sesión mock de desarrollo. Falla si el mock no está habilitado.
 */
export async function createMockSession(email: string): Promise<AdminSession> {
  if (!isMockAuthEnabled()) {
    throw new AppError("La autenticación mock no está habilitada.", {
      code: "MOCK_AUTH_DISABLED",
      statusCode: 403,
    });
  }

  const payload: MockSessionCookiePayload = {
    version: mockSessionSchemaVersion,
    mode: "mock",
    email,
    displayName: "Administrador simulado",
    isAdmin: true,
    createdAt: new Date().toISOString(),
  };

  const cookieStore = await cookies();
  cookieStore.set(
    appConfig.mockSessionCookieName,
    serializeMockSession(payload),
    getMockCookieOptions(),
  );

  return {
    mode: "mock",
    email: payload.email,
    displayName: payload.displayName,
    uid: null,
    isAdmin: true,
  };
}

/**
 * Elimina la cookie de sesión mock.
 */
export async function clearMockSession(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(appConfig.mockSessionCookieName, "", {
    ...getMockCookieOptions(),
    maxAge: 0,
  });
}

/**
 * Obtiene la sesión actual si existe.
 * Abstracción reemplazable: mañana leerá sesión Firebase validada en servidor.
 */
export async function getAdminSession(): Promise<AdminSession | null> {
  if (!isMockAuthEnabled()) {
    // Próxima etapa: validar cookie/sesión Firebase + custom claim admin.
    return null;
  }

  const cookieStore = await cookies();
  const rawValue = cookieStore.get(appConfig.mockSessionCookieName)?.value;

  if (!rawValue) {
    return null;
  }

  const payload = deserializeMockSession(rawValue);
  if (!payload) {
    await clearMockSession();
    return null;
  }

  return {
    mode: "mock",
    email: payload.email,
    displayName: payload.displayName,
    uid: null,
    isAdmin: true,
  };
}
