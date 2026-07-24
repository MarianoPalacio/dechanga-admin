/**
 * Configuración tipada de autenticación administrativa (cookies, TTL, políticas).
 * Sin secretos ni variables de entorno: valores de producto versionados en código.
 */

const EIGHT_HOURS_IN_SECONDS = 60 * 60 * 8;
const FIVE_MINUTES_IN_SECONDS = 5 * 60;

/**
 * Parámetros de la Firebase Session Cookie administrativa.
 */
export const authSessionConfig = {
  /** Nombre en desarrollo / HTTP local (sin prefijo __Host-). */
  cookieNameDevelopment: "dechanga_admin_session",
  /**
   * Nombre en producción HTTPS.
   * Prefijo __Host- exige Secure, Path=/ y sin atributo Domain.
   */
  cookieNameProduction: "__Host-dechanga_admin_session",
  /** TTL de la sesión administrativa (8 horas), en segundos. */
  maxAgeSeconds: EIGHT_HOURS_IN_SECONDS,
  /**
   * TTL en milisegundos para `createSessionCookie({ expiresIn })` en Gate 2.3.
   */
  expiresInMilliseconds: EIGHT_HOURS_IN_SECONDS * 1000,
  /**
   * El ID Token no puede convertirse en sesión si auth_time
   * tiene más de este margen (evita reutilizar tokens antiguos).
   */
  maxAuthAgeSeconds: FIVE_MINUTES_IN_SECONDS,
  cookieAttributes: {
    httpOnly: true,
    sameSite: "lax" as const,
    path: "/",
  },
} as const;

/**
 * Devuelve el nombre de cookie Firebase según el entorno de ejecución.
 */
export function getAuthSessionCookieName(): string {
  return process.env.NODE_ENV === "production"
    ? authSessionConfig.cookieNameProduction
    : authSessionConfig.cookieNameDevelopment;
}

/**
 * Indica si la cookie de sesión debe marcarse Secure.
 * En producción siempre; en desarrollo local HTTP suele ser false.
 */
export function shouldUseSecureAuthCookie(): boolean {
  return process.env.NODE_ENV === "production";
}
