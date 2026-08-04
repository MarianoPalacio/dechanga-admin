/**
 * Atributos y reglas defensivas del formulario de login.
 * Evitan envío nativo GET (credenciales en URL) cuando no hay JavaScript.
 */

/** Mensaje visible sin JavaScript (noscript / pre-hidratación). */
export const LOGIN_JS_REQUIRED_MESSAGE =
  "Necesitás JavaScript habilitado para iniciar sesión.";

/**
 * Atributos HTML del formulario Firebase (producción).
 * method=post: nunca query string.
 * action="#": no hay action hacia /login que procese credenciales.
 */
export const FIREBASE_LOGIN_NATIVE_FORM_ATTRIBUTES = {
  method: "post",
  action: "#",
} as const;

export type NativeLoginFormAttributes = {
  method?: string | null;
  action?: string | null;
};

/**
 * Indica si un form nativo podría filtrar credenciales en la URL (GET).
 */
export function canExposeCredentialsInUrl(attributes: NativeLoginFormAttributes): boolean {
  const method = (attributes.method ?? "get").trim().toLowerCase();
  return method === "get" || method === "";
}

/**
 * Indica si la action HTML apunta al login (envío nativo de credenciales a /login).
 */
export function hasNativeLoginPageAction(attributes: NativeLoginFormAttributes): boolean {
  if (attributes.action === null || attributes.action === undefined) {
    // Sin action → el navegador usa la URL actual (/login).
    return true;
  }

  const action = attributes.action.trim().toLowerCase();
  if (action.length === 0) {
    return true;
  }

  try {
    const url = new URL(action, "https://admin.invalid");
    return url.pathname === "/login" || url.pathname.endsWith("/login");
  } catch {
    return action === "/login" || action.endsWith("/login");
  }
}

/**
 * Defensa aceptable: POST + action no usable hacia /login.
 */
export function isDefensiveNativeLoginForm(attributes: NativeLoginFormAttributes): boolean {
  return (
    !canExposeCredentialsInUrl(attributes) && !hasNativeLoginPageAction(attributes)
  );
}

/**
 * Simula el query string de un submit nativo GET (solo para tests).
 * No debe usarse en runtime de producción.
 */
export function buildNativeGetSubmitSearchParams(fields: {
  email: string;
  password: string;
}): string {
  const params = new URLSearchParams();
  params.set("email", fields.email);
  params.set("password", fields.password);
  return params.toString();
}

/**
 * Verifica que un search string de URL no contenga password.
 */
export function urlSearchExposesPassword(search: string): boolean {
  const normalized = search.startsWith("?") ? search.slice(1) : search;
  if (normalized.length === 0) {
    return false;
  }

  const params = new URLSearchParams(normalized);
  const password = params.get("password");
  return typeof password === "string" && password.length > 0;
}

/**
 * Indica si el botón de login puede actuar como submit nativo / con JS.
 * Sin hidratación no debe ser type=submit habilitado.
 */
export function isLoginSubmitClientReady(options: {
  isClientReady: boolean;
  isPending: boolean;
}): boolean {
  return options.isClientReady && !options.isPending;
}

/**
 * Describe el type HTML del botón según hidratación (testeable sin DOM).
 */
export function resolveLoginSubmitButtonType(isClientReady: boolean): "submit" | "button" {
  return isClientReady ? "submit" : "button";
}

/**
 * Simula el contrato de onSubmit: siempre cancela el envío nativo.
 * Devuelve true si el flujo JS de login debe continuar.
 */
export function shouldContinueLoginAfterPreventDefault(options: {
  preventDefaultCalled: boolean;
  isClientReady: boolean;
}): boolean {
  if (!options.preventDefaultCalled) {
    return false;
  }

  return options.isClientReady;
}
