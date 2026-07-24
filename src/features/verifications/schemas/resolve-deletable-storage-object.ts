/**
 * Resolución segura de object paths borrables en Storage (Gate 3.5).
 * Extiende parseStorageObjectRef con validación de bucket y prefijo users/.
 */

import { parseStorageObjectRef } from "@/features/verifications/schemas/parse-storage-ref";

export const RETENTION_ALLOWED_OBJECT_PREFIX = "users/";

export type DeletableStorageObject =
  | { status: "ok"; bucket: string; objectPath: string }
  | { status: "empty" }
  | { status: "rejected"; reason: string };

/**
 * Normaliza un path de objeto y rechaza traversal o prefijos inesperados.
 */
export function assertSafeUserObjectPath(objectPath: string): string | null {
  const trimmed = objectPath.trim().replace(/^\/+/, "");
  if (trimmed.length === 0) {
    return null;
  }

  if (trimmed.includes("..") || trimmed.includes("\\")) {
    return null;
  }

  if (!trimmed.startsWith(RETENTION_ALLOWED_OBJECT_PREFIX)) {
    return null;
  }

  // users/{uid}/... requiere al menos un segmento adicional.
  const parts = trimmed.split("/").filter((part) => part.length > 0);
  if (parts.length < 3) {
    return null;
  }

  return trimmed;
}

/**
 * Convierte una referencia cruda en bucket + path borrable, o rechazo controlado.
 */
export function resolveDeletableStorageObject(
  value: unknown,
  expectedBucket: string,
): DeletableStorageObject {
  const parsed = parseStorageObjectRef(value);

  if (parsed.kind === "empty") {
    return { status: "empty" };
  }

  if (parsed.kind === "unsupported") {
    return { status: "rejected", reason: "unsupported_ref" };
  }

  if (parsed.kind === "relative_path") {
    const objectPath = assertSafeUserObjectPath(parsed.objectPath);
    if (!objectPath) {
      return { status: "rejected", reason: "unsafe_or_unexpected_prefix" };
    }

    if (!expectedBucket) {
      return { status: "rejected", reason: "bucket_not_configured" };
    }

    return { status: "ok", bucket: expectedBucket, objectPath };
  }

  if (parsed.bucket !== expectedBucket) {
    return { status: "rejected", reason: "bucket_mismatch" };
  }

  const objectPath = assertSafeUserObjectPath(parsed.objectPath);
  if (!objectPath) {
    return { status: "rejected", reason: "unsafe_or_unexpected_prefix" };
  }

  return { status: "ok", bucket: parsed.bucket, objectPath };
}
