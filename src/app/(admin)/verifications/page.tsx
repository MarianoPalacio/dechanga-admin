/**
 * Ruta privada del módulo de verificaciones de identidad.
 * Carga el listado pendiente vía Server Component (solo lectura).
 */

import { VerificationsPendingList } from "@/features/verifications/components/VerificationsPendingList";
import { isModuleEnabled } from "@/config/modules";
import { AppError } from "@/lib/errors/app-error";

/**
 * Página de listado de verificaciones pendientes.
 */
export default async function VerificationsPage() {
  if (!isModuleEnabled("verifications")) {
    throw new AppError("El módulo de verificaciones no está habilitado.", {
      code: "MODULE_DISABLED",
      statusCode: 404,
    });
  }

  return <VerificationsPendingList />;
}
