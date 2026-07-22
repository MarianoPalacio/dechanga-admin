/**
 * Utilidades compartidas de normalización para variables de entorno.
 */

import { z } from "zod";

/**
 * Convierte strings vacíos o solo espacios en undefined.
 */
function emptyToUndefined(value: unknown): unknown {
  if (typeof value !== "string") {
    return value;
  }

  const trimmed = value.trim();
  return trimmed.length === 0 ? undefined : trimmed;
}

/** String de entorno opcional: vacío se trata como no configurado. */
export const optionalConfiguredString = z.preprocess(
  emptyToUndefined,
  z.string().min(1).optional(),
);
