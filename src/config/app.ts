/**
 * Configuración general de la aplicación DeChanga Admin.
 * Centraliza metadatos y constantes de producto sin secretos.
 */

export const appConfig = {
  name: "DeChanga Admin",
  description: "Panel web administrativo independiente para operaciones de DeChanga.",
  /** Cookie distinta de la sesión Firebase real (`config/auth.ts`). */
  mockSessionCookieName: "dechanga_admin_mock_session",
  /** Duración de la sesión mock en segundos (8 horas). */
  mockSessionMaxAgeSeconds: 60 * 60 * 8,
} as const;
