/**
 * Ruta privada del módulo de verificaciones de identidad.
 * Historial con filtros vía searchParams (Gate 3.4).
 */

import { unstable_noStore as noStore } from "next/cache";

import { VerificationsHistoryList } from "@/features/verifications/components/VerificationsHistoryList";
import { isModuleEnabled } from "@/config/modules";
import { AppError } from "@/lib/errors/app-error";

export const dynamic = "force-dynamic";

type VerificationsPageProps = {
  searchParams: Promise<{
    status?: string | string[];
    q?: string | string[];
    dateFrom?: string | string[];
    dateTo?: string | string[];
  }>;
};

/**
 * Página de consulta/historial de verificaciones.
 */
export default async function VerificationsPage({ searchParams }: VerificationsPageProps) {
  noStore();

  if (!isModuleEnabled("verifications")) {
    throw new AppError("El módulo de verificaciones no está habilitado.", {
      code: "MODULE_DISABLED",
      statusCode: 404,
    });
  }

  const resolvedSearchParams = await searchParams;
  return <VerificationsHistoryList searchParams={resolvedSearchParams} />;
}
