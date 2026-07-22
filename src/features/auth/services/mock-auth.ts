/**
 * Acciones de servidor para autenticación mock de desarrollo.
 * No almacenan contraseñas. No usan Firebase en esta etapa.
 */

"use server";

import { redirect } from "next/navigation";

import { loginFormSchema } from "@/features/auth/schemas/login";
import { clearMockSession, createMockSession } from "@/lib/auth/session";
import { isMockAuthEnabled } from "@/lib/env/server";
import { AppError } from "@/lib/errors/app-error";

export type MockLoginState = {
  status: "idle" | "error";
  message: string | null;
};

/**
 * Inicia una sesión mock a partir del formulario de login.
 * Solo funciona con ADMIN_AUTH_MOCK_ENABLED fuera de production.
 */
export async function signInWithMockAuth(
  _previousState: MockLoginState,
  formData: FormData,
): Promise<MockLoginState> {
  if (!isMockAuthEnabled()) {
    return {
      status: "error",
      message: "El modo mock no está habilitado en este entorno.",
    };
  }

  const parsed = loginFormSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });

  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    return {
      status: "error",
      message: firstIssue?.message ?? "Datos de acceso inválidos.",
    };
  }

  try {
    await createMockSession(parsed.data.email);
  } catch (error) {
    const message =
      error instanceof AppError ? error.message : "No se pudo iniciar la sesión de desarrollo.";

    return {
      status: "error",
      message,
    };
  }

  redirect("/verifications");
}

/**
 * Cierra la sesión mock y vuelve al login.
 */
export async function signOutMockAuth(): Promise<void> {
  await clearMockSession();
  redirect("/login");
}
