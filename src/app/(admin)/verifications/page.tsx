/**
 * Ruta privada del módulo de verificaciones de identidad.
 * La autenticación la exige el layout (admin); aquí solo se valida el módulo.
 */

import { VerificationsPlaceholder } from "@/features/verifications/components/VerificationsPlaceholder";
import { isModuleEnabled } from "@/config/modules";
import { AppError } from "@/lib/errors/app-error";

/**
 * Placeholder profesional del módulo habilitado en esta etapa.
 */
export default async function VerificationsPage() {
  if (!isModuleEnabled("verifications")) {
    throw new AppError("El módulo de verificaciones no está habilitado.", {
      code: "MODULE_DISABLED",
      statusCode: 404,
    });
  }

  return <VerificationsPlaceholder />;
}
