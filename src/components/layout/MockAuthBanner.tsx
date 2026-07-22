/**
 * Banner visible cuando el panel opera con autenticación mock de desarrollo.
 */

type MockAuthBannerProps = {
  email: string;
};

/**
 * Muestra un aviso permanente de modo de desarrollo.
 */
export function MockAuthBanner({ email }: MockAuthBannerProps) {
  return (
    <div
      className="border-b border-amber-200 bg-amber-50 px-4 py-2 text-center text-sm text-amber-950"
      role="status"
    >
      Modo de desarrollo — autenticación simulada activa ({email}). No usar en producción.
    </div>
  );
}
