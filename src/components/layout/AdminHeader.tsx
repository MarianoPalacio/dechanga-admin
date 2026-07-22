/**
 * Encabezado simple del área administrativa.
 */

import { appConfig } from "@/config/app";

/**
 * Barra superior del layout privado.
 */
export function AdminHeader() {
  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex w-full max-w-5xl items-center justify-between px-4 py-4">
        <div>
          <p className="text-lg font-semibold text-slate-900">{appConfig.name}</p>
          <p className="text-sm text-slate-500">Panel administrativo</p>
        </div>
        <nav aria-label="Módulos habilitados">
          <span className="text-sm font-medium text-slate-700">Verificaciones</span>
        </nav>
      </div>
    </header>
  );
}
