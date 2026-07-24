/**
 * Identificador opaco de ruta para /verifications/[id].
 * Codifica uid + verificationId sin exponer path Firestore crudo.
 */

const FIRESTORE_SEGMENT_PATTERN = /^[A-Za-z0-9_-]{1,128}$/;

export type VerificationRouteParts = {
  userId: string;
  verificationId: string;
};

/**
 * Indica si un segmento es un id Firestore/Auth aceptable (sin path traversal).
 */
export function isSafeFirestoreSegment(value: string): boolean {
  return FIRESTORE_SEGMENT_PATTERN.test(value);
}

/**
 * Codifica uid + id de verificación para la URL pública.
 */
export function encodeVerificationRouteId(userId: string, verificationId: string): string | null {
  if (!isSafeFirestoreSegment(userId) || !isSafeFirestoreSegment(verificationId)) {
    return null;
  }

  return Buffer.from(`${userId}:${verificationId}`, "utf8").toString("base64url");
}

/**
 * Decodifica y valida el parámetro de ruta. Devuelve null si es inválido.
 */
export function decodeVerificationRouteId(routeId: string): VerificationRouteParts | null {
  if (typeof routeId !== "string" || routeId.trim().length === 0 || routeId.length > 512) {
    return null;
  }

  let decoded: string;
  try {
    decoded = Buffer.from(routeId, "base64url").toString("utf8");
  } catch {
    return null;
  }

  const separatorIndex = decoded.indexOf(":");
  if (separatorIndex <= 0 || separatorIndex === decoded.length - 1) {
    return null;
  }

  const userId = decoded.slice(0, separatorIndex);
  const verificationId = decoded.slice(separatorIndex + 1);

  if (!isSafeFirestoreSegment(userId) || !isSafeFirestoreSegment(verificationId)) {
    return null;
  }

  if (decoded.includes("/") || decoded.includes("..")) {
    return null;
  }

  return { userId, verificationId };
}
