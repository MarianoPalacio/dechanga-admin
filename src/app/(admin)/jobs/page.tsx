/**
 * Listado administrativo de publicaciones (colección jobs).
 */

import { unstable_noStore as noStore } from "next/cache";

import { JobsListView } from "@/features/jobs/components/JobsListView";
import { isModuleEnabled } from "@/config/modules";
import { AppError } from "@/lib/errors/app-error";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type JobsPageProps = {
  searchParams: Promise<{
    cursor?: string | string[];
  }>;
};

/**
 * Página /jobs protegida por el layout admin.
 */
export default async function JobsPage({ searchParams }: JobsPageProps) {
  noStore();

  if (!isModuleEnabled("jobs")) {
    throw new AppError("El módulo de publicaciones no está habilitado.", {
      code: "MODULE_DISABLED",
      statusCode: 404,
    });
  }

  const resolvedSearchParams = await searchParams;
  return <JobsListView searchParams={resolvedSearchParams} />;
}
