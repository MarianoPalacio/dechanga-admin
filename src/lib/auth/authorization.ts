/**
 * Autorización administrativa del lado servidor.
 * Hoy valida sesión mock; mañana validará ID Token + custom claim admin=true.
 */

import "server-only";

import { redirect } from "next/navigation";

import { getAdminSession } from "@/lib/auth/session";
import { AdminSession } from "@/lib/auth/types";
import { AppError } from "@/lib/errors/app-error";

/**
 * Exige una sesión administrativa válida.
 * No confiar solo en ocultar UI: esta guarda corre en el servidor.
 */
export async function requireAdminSession(): Promise<AdminSession> {
  const session = await getAdminSession();

  if (!session) {
    redirect("/login");
  }

  if (!session.isAdmin) {
    throw new AppError("No tenés permisos de administrador.", {
      code: "ADMIN_CLAIM_REQUIRED",
      statusCode: 403,
    });
  }

  return session;
}
