/**
 * Tipos de sesión administrativa (infraestructura de auth).
 * Ubicados en lib para que features y app dependan de lib, no al revés.
 */

export type AuthMode = "mock" | "firebase";

export type AdminSession = {
  mode: AuthMode;
  email: string;
  displayName: string;
  /**
   * En modo firebase futuro: uid del usuario autenticado.
   * En modo mock no hay uid real de Firebase.
   */
  uid: string | null;
  /**
   * En modo firebase futuro: claim admin validado en servidor.
   * En modo mock se asume true solo para desarrollo.
   */
  isAdmin: boolean;
};
