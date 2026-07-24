/**
 * Botón reutilizable de cierre de sesión administrativa.
 * Mock: Server Action. Firebase: DELETE session + signOut del Client SDK.
 */

"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";

import { AuthMode } from "@/lib/auth/types";
import { signOutMockAuth } from "@/features/auth/services/mock-auth";
import { signOutFirebaseAndClearSession } from "@/features/auth/services/firebase-client-auth";

type LogoutButtonProps = {
  mode: AuthMode;
};

/**
 * Cierra la sesión según el modo activo y vuelve a /login.
 */
export function LogoutButton({ mode }: LogoutButtonProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  if (mode === "mock") {
    return (
      <form action={signOutMockAuth}>
        <button
          type="submit"
          className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
        >
          Cerrar sesión simulada
        </button>
      </form>
    );
  }

  /**
   * Logout real: limpia cookie de servidor y sesión del cliente.
   */
  function handleLogout() {
    startTransition(async () => {
      await signOutFirebaseAndClearSession();
      router.replace("/login");
      router.refresh();
    });
  }

  return (
    <button
      type="button"
      onClick={handleLogout}
      disabled={isPending}
      className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
    >
      {isPending ? "Cerrando sesión…" : "Cerrar sesión"}
    </button>
  );
}
