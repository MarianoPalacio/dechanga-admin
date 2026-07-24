/**
 * Pantalla pública de acceso a DeChanga Admin.
 * Si ya hay Session Cookie administrativa válida, redirige al área privada.
 */

import { redirect } from "next/navigation";

import { LoginForm } from "@/features/auth/components/LoginForm";
import { appConfig } from "@/config/app";
import { getAdminSession } from "@/lib/auth/session";
import { isMockAuthEnabled } from "@/lib/env/server";

export const dynamic = "force-dynamic";

/**
 * Muestra el login o redirige si la sesión administrativa ya existe.
 */
export default async function LoginPage() {
  const session = await getAdminSession();
  if (session) {
    redirect("/verifications");
  }

  const mockEnabled = isMockAuthEnabled();

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-center gap-8 px-4 py-12">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-semibold text-slate-900">{appConfig.name}</h1>
        <p className="text-slate-600">
          Panel web administrativo independiente para operaciones internas de DeChanga.
        </p>
      </div>

      {mockEnabled ? (
        <div
          className="rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950"
          role="status"
        >
          Modo de desarrollo — la autenticación está simulada y no utiliza Firebase Authentication.
        </div>
      ) : null}

      <div className="rounded-lg border border-slate-200 bg-white p-6 shadow-sm">
        <LoginForm mockEnabled={mockEnabled} />
      </div>
    </main>
  );
}
