/**
 * Parseo defensivo de referencias Storage sin loguear paths ni tokens.
 */

export type ParsedStorageObjectRef =
  | { kind: "firebase_download_url"; bucket: string; objectPath: string }
  | { kind: "gs_uri"; bucket: string; objectPath: string }
  | { kind: "relative_path"; objectPath: string }
  | { kind: "empty" }
  | { kind: "unsupported" };

/**
 * Interpreta strings de Storage usados por FlutterFlow / Firestore.
 * No registra el valor original.
 */
export function parseStorageObjectRef(value: unknown): ParsedStorageObjectRef {
  if (value === null || value === undefined) {
    return { kind: "empty" };
  }

  if (typeof value !== "string") {
    return { kind: "unsupported" };
  }

  const trimmed = value.trim();
  if (trimmed.length === 0) {
    return { kind: "empty" };
  }

  if (trimmed.startsWith("gs://")) {
    const withoutScheme = trimmed.slice("gs://".length);
    const slashIndex = withoutScheme.indexOf("/");
    if (slashIndex <= 0 || slashIndex === withoutScheme.length - 1) {
      return { kind: "unsupported" };
    }

    return {
      kind: "gs_uri",
      bucket: withoutScheme.slice(0, slashIndex),
      objectPath: withoutScheme.slice(slashIndex + 1),
    };
  }

  if (trimmed.startsWith("https://firebasestorage.googleapis.com/")) {
    try {
      const url = new URL(trimmed);
      const match = url.pathname.match(/^\/v0\/b\/([^/]+)\/o\/(.+)$/);
      if (!match) {
        return { kind: "unsupported" };
      }

      const bucket = decodeURIComponent(match[1] ?? "");
      const objectPath = decodeURIComponent(match[2] ?? "");
      if (!bucket || !objectPath || objectPath.includes("..")) {
        return { kind: "unsupported" };
      }

      return { kind: "firebase_download_url", bucket, objectPath };
    } catch {
      return { kind: "unsupported" };
    }
  }

  if (trimmed.startsWith("users/") && !trimmed.includes("://") && !trimmed.includes("..")) {
    return { kind: "relative_path", objectPath: trimmed };
  }

  return { kind: "unsupported" };
}
