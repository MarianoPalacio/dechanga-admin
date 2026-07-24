/**
 * Detalle de verificación de identidad (lectura + decisión Gate 3.3).
 * Protegido por el layout (admin); sin cache; robots noindex.
 */

import { notFound } from "next/navigation";
import { unstable_noStore as noStore } from "next/cache";
import type { Metadata } from "next";

import { VerificationDetailView } from "@/features/verifications/components/VerificationDetailView";
import { getVerificationDetail } from "@/features/verifications/services/get-verification-detail";
import { isModuleEnabled } from "@/config/modules";
import { getAdminSession } from "@/lib/auth/session";
import { AppError } from "@/lib/errors/app-error";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export const metadata: Metadata = {
  title: "Detalle de verificación",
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

type VerificationDetailPageProps = {
  params: Promise<{ id: string }>;
};

/**
 * Página de detalle: resuelve el id opaco y renderiza datos normalizados.
 */
export default async function VerificationDetailPage({ params }: VerificationDetailPageProps) {
  noStore();

  if (!isModuleEnabled("verifications")) {
    throw new AppError("El módulo de verificaciones no está habilitado.", {
      code: "MODULE_DISABLED",
      statusCode: 404,
    });
  }

  const session = await getAdminSession();
  if (!session) {
    return null;
  }

  const { id } = await params;
  const result = await getVerificationDetail(id);

  if (result.status === "invalid_id" || result.status === "not_found") {
    notFound();
  }

  if (result.status === "error") {
    return (
      <section className="mx-auto flex w-full max-w-3xl flex-col gap-4">
        <h1 className="text-2xl font-semibold text-slate-900">Detalle de verificación</h1>
        <p
          role="alert"
          className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900"
        >
          No se pudo cargar la verificación. Intentá nuevamente.
        </p>
      </section>
    );
  }

  return <VerificationDetailView detail={result.detail} mode={session.mode} />;
}
