/**
 * Layout del área privada administrativa.
 * Protege rutas en servidor mediante la abstracción de sesión.
 */

import { AdminHeader } from "@/components/layout/AdminHeader";
import { MockAuthBanner } from "@/components/layout/MockAuthBanner";
import { requireAdminSession } from "@/lib/auth/authorization";

export const dynamic = "force-dynamic";

/**
 * Envuelve las rutas privadas y exige sesión administrativa.
 */
export default async function AdminLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const session = await requireAdminSession();

  return (
    <div className="min-h-screen bg-slate-50">
      {session.mode === "mock" ? <MockAuthBanner email={session.email} /> : null}
      <AdminHeader />
      <main className="mx-auto w-full max-w-5xl px-4 py-8">{children}</main>
    </div>
  );
}
