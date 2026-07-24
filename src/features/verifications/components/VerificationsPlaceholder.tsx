/**
 * Placeholder del módulo de verificaciones de identidad.
 * Confirma sesión administrativa activa. Sin Firestore ni datos inventados.
 */

import { LogoutButton } from "@/features/auth/components/LogoutButton";
import { getAdminSession } from "@/lib/auth/session";

/**
 * Pantalla privada mínima del módulo de verificaciones.
 */
export async function VerificationsPlaceholder() {
  const session = await getAdminSession();

  // El layout (admin) ya ejecutó requireAdminSession(); esto solo cubre el render.
  if (!session) {
    return null;
  }

  return (
    <section className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold text-slate-900">Verificaciones de identidad</h1>
        <p className="text-slate-600">
          Este módulo se conectará a Firestore en una etapa posterior. Por ahora solo confirma la
          sesión administrativa.
        </p>
      </div>

      <div className="rounded-md border border-slate-200 bg-white px-4 py-3 text-sm text-slate-800">
        <p className="font-medium text-slate-900">Sesión administrativa activa</p>
        {session.email ? <p className="mt-1">Administrador: {session.email}</p> : null}
        <p className="mt-1 text-slate-600">Modo: {session.mode}</p>
      </div>

      <LogoutButton mode={session.mode} />
    </section>
  );
}
