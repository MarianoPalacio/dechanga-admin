/**
 * Resolución pura de bucket + object path para Signed URLs de documentos.
 * Misma tolerancia de formatos que el detalle (URL Firebase, gs://, path relativo).
 */

import { parseStorageObjectRef } from "@/features/verifications/schemas/parse-storage-ref";

export type ResolvedDocumentStorageRef =
  | { status: "empty" }
  | { status: "unsupported" }
  | { status: "ok"; bucket: string; objectPath: string };

/**
 * Convierte una referencia cruda en bucket/path firmable, o estado degradado.
 */
export function resolveDocumentStorageRef(
  value: unknown,
  defaultBucket: string | undefined,
): ResolvedDocumentStorageRef {
  const parsed = parseStorageObjectRef(value);
  if (parsed.kind === "empty") {
    return { status: "empty" };
  }

  if (parsed.kind === "unsupported") {
    return { status: "unsupported" };
  }

  if (parsed.kind === "relative_path") {
    if (!defaultBucket || defaultBucket.trim().length === 0) {
      return { status: "unsupported" };
    }

    return { status: "ok", bucket: defaultBucket, objectPath: parsed.objectPath };
  }

  return { status: "ok", bucket: parsed.bucket, objectPath: parsed.objectPath };
}
