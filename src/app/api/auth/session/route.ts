/**
 * Route Handlers de sesión administrativa (Firebase Session Cookie).
 * POST crea la cookie a partir de un ID Token; DELETE solo la elimina.
 * Runtime Node.js obligatorio (firebase-admin).
 */

import { NextResponse } from "next/server";

import { createSessionRequestSchema } from "@/features/auth/schemas/session-request";
import { assertAllowedAuthOrigin } from "@/lib/auth/origins";
import { clearSession, createSession } from "@/lib/auth/firebase-session";
import { AppError } from "@/lib/errors/app-error";

export const runtime = "nodejs";

type AuthApiBody = {
  status: "ok" | "error";
  message?: string;
};

/**
 * Respuesta JSON mínima sin tokens ni detalles sensibles.
 */
function jsonResponse(statusCode: number, body: AuthApiBody): NextResponse<AuthApiBody> {
  return NextResponse.json(body, { status: statusCode });
}

/**
 * Mapea AppError / fallos desconocidos a 401 | 403 | 500.
 */
function errorResponse(error: unknown): NextResponse<AuthApiBody> {
  if (error instanceof AppError) {
    const statusCode =
      error.statusCode === 401 || error.statusCode === 403 ? error.statusCode : 500;

    return jsonResponse(statusCode, {
      status: "error",
      message: error.message,
    });
  }

  return jsonResponse(500, {
    status: "error",
    message: "No se pudo procesar la solicitud de autenticación.",
  });
}

/**
 * Valida Origin y Content-Type de un request de sesión.
 */
function assertSessionRequestHeaders(request: Request, options: { requireJson: boolean }): void {
  assertAllowedAuthOrigin(request.headers.get("origin"));

  if (options.requireJson) {
    const contentType = request.headers.get("content-type");
    if (!contentType || !contentType.toLowerCase().includes("application/json")) {
      throw new AppError("Content-Type inválido.", {
        code: "INVALID_CONTENT_TYPE",
        statusCode: 401,
      });
    }
  }
}

/**
 * Crea la Session Cookie administrativa.
 * Body: { idToken }. Nunca devuelve tokens.
 */
export async function POST(request: Request): Promise<NextResponse<AuthApiBody>> {
  try {
    assertSessionRequestHeaders(request, { requireJson: true });

    let rawBody: unknown;
    try {
      rawBody = await request.json();
    } catch {
      throw new AppError("Body JSON inválido.", {
        code: "INVALID_JSON_BODY",
        statusCode: 401,
      });
    }

    const parsed = createSessionRequestSchema.safeParse(rawBody);
    if (!parsed.success) {
      throw new AppError("Solicitud de sesión inválida.", {
        code: "INVALID_SESSION_REQUEST",
        statusCode: 401,
      });
    }

    await createSession(parsed.data.idToken);

    return jsonResponse(200, { status: "ok" });
  } catch (error) {
    return errorResponse(error);
  }
}

/**
 * Cierra la sesión administrativa borrando solo la Session Cookie.
 * No revoca refresh tokens.
 */
export async function DELETE(request: Request): Promise<NextResponse<AuthApiBody>> {
  try {
    assertSessionRequestHeaders(request, { requireJson: false });
    await clearSession();
    return jsonResponse(200, { status: "ok" });
  } catch (error) {
    return errorResponse(error);
  }
}
