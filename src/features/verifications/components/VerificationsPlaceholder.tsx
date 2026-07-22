/**
 * Placeholder del módulo de verificaciones de identidad.
 * No consulta Firestore ni muestra datos inventados.
 * Asume que el layout admin ya validó la sesión; solo lee datos para mostrar.
 */

import { signOutMockAuth } from "@/features/auth/services/mock-auth";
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
          Este módulo se conectará a Firebase en la siguiente etapa. Por ahora solo existe la
          estructura del panel administrativo, sin lectura ni escritura de datos reales.
        </p>
      </div>

      <div className="rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950">
        <p className="font-medium">Sesión de desarrollo</p>
        <p className="mt-1">
          Administrador simulado: {session.displayName} ({session.email})
        </p>
        <p className="mt-1">Modo de autenticación: {session.mode}</p>
      </div>

      <form action={signOutMockAuth}>
        <button
          type="submit"
          className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 transition hover:bg-slate-50"
        >
          Cerrar sesión simulada
        </button>
      </form>
    </section>
  );
}
