/**
 * Formulario de acceso al panel.
 * Modo mock (dev) o Firebase Auth real + Session Cookie.
 */

"use client";

import { FormEvent, useActionState, useState, useTransition } from "react";
import { useRouter } from "next/navigation";

import { MockLoginState, signInWithMockAuth } from "@/features/auth/services/mock-auth";
import {
  GENERIC_LOGIN_ERROR,
  signInWithFirebaseAndCreateSession,
} from "@/features/auth/services/firebase-client-auth";

const initialMockState: MockLoginState = {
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
  if (mockEnabled) {
    return <MockLoginForm />;
  }

  return <FirebaseLoginForm />;
}

/**
 * Login simulado (solo desarrollo con ADMIN_AUTH_MOCK_ENABLED).
 */
function MockLoginForm() {
  const [state, formAction, isPending] = useActionState(signInWithMockAuth, initialMockState);

  return (
    <form action={formAction} className="flex w-full flex-col gap-4">
      <EmailPasswordFields disabled={isPending} />
      {state.message ? (
        <p className="text-sm text-red-700" role="alert">
          {state.message}
        </p>
      ) : null}
      <SubmitButton pending={isPending} />
    </form>
  );
}

/**
 * Login real: Client Auth → ID Token → POST /api/auth/session.
 */
function FirebaseLoginForm() {
  const router = useRouter();
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  /**
   * Envía credenciales a Firebase y crea la sesión administrativa del servidor.
   */
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);

    const formData = new FormData(event.currentTarget);
    const email = String(formData.get("email") ?? "");
    const password = String(formData.get("password") ?? "");

    startTransition(async () => {
      try {
        await signInWithFirebaseAndCreateSession(email, password);
        router.replace("/verifications");
        router.refresh();
      } catch {
        setErrorMessage(GENERIC_LOGIN_ERROR);
      }
    });
  }

  return (
    <form onSubmit={handleSubmit} className="flex w-full flex-col gap-4">
      <EmailPasswordFields disabled={isPending} />
      {errorMessage ? (
        <p className="text-sm text-red-700" role="alert">
          {errorMessage}
        </p>
      ) : null}
      <SubmitButton pending={isPending} />
    </form>
  );
}

type FieldProps = {
  disabled: boolean;
};

/**
 * Campos email y contraseña compartidos.
 */
function EmailPasswordFields({ disabled }: FieldProps) {
  return (
    <>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="email" className="text-sm font-medium text-slate-700">
          Email
        </label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          required
          disabled={disabled}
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
          disabled={disabled}
          className="rounded-md border border-slate-300 bg-white px-3 py-2 text-slate-900 outline-none focus:border-slate-500 focus:ring-2 focus:ring-slate-200 disabled:cursor-not-allowed disabled:bg-slate-100"
        />
      </div>
    </>
  );
}

type SubmitButtonProps = {
  pending: boolean;
};

/**
 * Botón de envío con estado de carga.
 */
function SubmitButton({ pending }: SubmitButtonProps) {
  return (
    <button
      type="submit"
      disabled={pending}
      className="rounded-md bg-slate-900 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-400"
    >
      {pending ? "Ingresando…" : "Ingresar"}
    </button>
  );
}
