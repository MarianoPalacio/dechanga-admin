/**
 * Allowlist de orígenes para protección CSRF de la Session API.
 * Solo servidor. POST/DELETE /api/auth/session validan Origin con estos helpers.
 * Requests de navegador sin Origin se rechazan. SameSite no es la única defensa.
 */

import "server-only";

import { getServerEnv } from "@/lib/env/server";
import { AppError } from "@/lib/errors/app-error";

/**
 * Devuelve la allowlist configurada en AUTH_ALLOWED_ORIGINS.
 */
export function getAllowedAuthOrigins(): string[] {
  return getServerEnv().authAllowedOrigins;
}

/**
 * Indica si un Origin concreto está permitido.
 * `null`/`undefined`/vacío → no permitido.
 */
export function isAllowedAuthOrigin(origin: string | null | undefined): boolean {
  if (!origin || origin.trim().length === 0) {
    return false;
  }

  return getAllowedAuthOrigins().includes(origin);
}

/**
 * Valida un Origin ya extraído del request (header Origin).
 */
export function assertAllowedAuthOrigin(origin: string | null | undefined): void {
  if (!isAllowedAuthOrigin(origin)) {
    throw new AppError("Origen no permitido para operaciones de autenticación.", {
      code: "AUTH_ORIGIN_NOT_ALLOWED",
      statusCode: 403,
    });
  }
}
