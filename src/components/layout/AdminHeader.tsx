/**
 * Encabezado del área administrativa con navegación de módulos habilitados.
 */

import Link from "next/link";

import { appConfig } from "@/config/app";
import { isModuleEnabled } from "@/config/modules";

/**
 * Barra superior del layout privado.
 */
export function AdminHeader() {
  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-lg font-semibold text-slate-900">{appConfig.name}</p>
          <p className="text-sm text-slate-500">Panel administrativo</p>
        </div>
        <nav aria-label="Módulos habilitados" className="flex flex-wrap gap-4">
          {isModuleEnabled("verifications") ? (
            <Link
              href="/verifications"
              className="text-sm font-medium text-slate-700 underline-offset-4 hover:underline"
            >
              Verificaciones
            </Link>
          ) : null}
          {isModuleEnabled("jobs") ? (
            <Link
              href="/jobs"
              className="text-sm font-medium text-slate-700 underline-offset-4 hover:underline"
            >
              Publicaciones
            </Link>
          ) : null}
        </nav>
      </div>
    </header>
  );
}
