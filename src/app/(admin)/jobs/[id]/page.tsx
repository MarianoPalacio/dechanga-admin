/**
 * Detalle de una publicación (jobs/{id}) para moderación.
 */

import { notFound } from "next/navigation";
import { unstable_noStore as noStore } from "next/cache";
import type { Metadata } from "next";

import { JobDetailView } from "@/features/jobs/components/JobDetailView";
import { getJobDetail } from "@/features/jobs/services/get-job-detail";
import { isModuleEnabled } from "@/config/modules";
import { getAdminSession } from "@/lib/auth/session";
import { AppError } from "@/lib/errors/app-error";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export const metadata: Metadata = {
  title: "Detalle de publicación",
  robots: {
    index: false,
    follow: false,
    nocache: true,
    googleBot: {
      index: false,
      follow: false,
      noimageindex: true,
      noarchive: true,
    },
  },
};

type JobDetailPageProps = {
  params: Promise<{ id: string }>;
};

/**
 * Resuelve jobs/{id} y muestra el detalle normalizado.
 */
export default async function JobDetailPage({ params }: JobDetailPageProps) {
  noStore();

  if (!isModuleEnabled("jobs")) {
    throw new AppError("El módulo de publicaciones no está habilitado.", {
      code: "MODULE_DISABLED",
      statusCode: 404,
    });
  }

  const session = await getAdminSession();
  if (!session) {
    return null;
  }

  const { id } = await params;
  const result = await getJobDetail(id);

  if (result.status === "invalid_id" || result.status === "not_found") {
    notFound();
  }

  if (result.status === "error") {
    return (
      <section className="flex flex-col gap-4">
        <h1 className="text-2xl font-semibold text-slate-900">Detalle de publicación</h1>
        <p
          role="alert"
          className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900"
        >
          No se pudo cargar la publicación. Intentá nuevamente.
        </p>
      </section>
    );
  }

  return <JobDetailView detail={result.detail} mode={session.mode} />;
}
