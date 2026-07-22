/**
 * Formulario visual de acceso al panel.
 * En desarrollo puede crear una sesión mock; no autentica contra Firebase todavía.
 */

"use client";

import { useActionState } from "react";

import { MockLoginState, signInWithMockAuth } from "@/features/auth/services/mock-auth";

const initialState: MockLoginState = {
  status: "idle",
  message: null,
};

type LoginFormProps = {
  mockEnabled: boolean;
};

/**
 * Renderiza el formulario de email/contraseña del login administrativo.
 */
export function LoginForm({ mockEnabled }: LoginFormProps) {
  const [state, formAction, isPending] = useActionState(signInWithMockAuth, initialState);

  return (
    <form action={formAction} className="flex w-full flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <label htmlFor="email" className="text-sm font-medium text-slate-700">
          Email
        </label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="username"
          required
          disabled={!mockEnabled || isPending}
          className="rounded-md border border-slate-300 bg-white px-3 py-2 text-slate-900 outline-none focus:border-slate-500 focus:ring-2 focus:ring-slate-200 disabled:cursor-not-allowed disabled:bg-slate-100"
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="password" className="text-sm font-medium text-slate-700">
          Contraseña
        </label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          disabled={!mockEnabled || isPending}
          className="rounded-md border border-slate-300 bg-white px-3 py-2 text-slate-900 outline-none focus:border-slate-500 focus:ring-2 focus:ring-slate-200 disabled:cursor-not-allowed disabled:bg-slate-100"
        />
      </div>

      {state.message ? (
        <p className="text-sm text-red-700" role="alert">
          {state.message}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={!mockEnabled || isPending}
        className="rounded-md bg-slate-900 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-400"
      >
        {isPending ? "Ingresando…" : "Ingresar"}
      </button>

      {!mockEnabled ? (
        <p className="text-sm text-slate-600">
          La autenticación real con Firebase se habilitará en la próxima etapa. El modo mock no está
          activo en este entorno.
        </p>
      ) : null}
    </form>
  );
}
