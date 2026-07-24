/**
 * Campos reales de Storage sensibles en identity_verifications (Gate 3.5).
 * Solo incluye claves auditadas o aliases ya usados en el detalle.
 */

/** Campos primarios auditados en producción. */
export const PRIMARY_SENSITIVE_STORAGE_FIELDS = ["dni_photo_path", "selfie_path"] as const;

/**
 * Aliases tolerados solo si aparecen (lectura/borrado defensivo).
 * El dorso no existe en muestreos reales; se mantiene por compatibilidad.
 */
export const ALIAS_SENSITIVE_STORAGE_FIELDS = [
  "dni_front_path",
  "dni_frente_path",
  "dni_back_path",
  "dni_dorso_path",
  "dni_photo_back_path",
] as const;

export const SENSITIVE_STORAGE_FIELD_KEYS = [
  ...PRIMARY_SENSITIVE_STORAGE_FIELDS,
  ...ALIAS_SENSITIVE_STORAGE_FIELDS,
] as const;

export type SensitiveStorageFieldKey = (typeof SENSITIVE_STORAGE_FIELD_KEYS)[number];

export type SensitiveStorageReference = {
  field: SensitiveStorageFieldKey;
  value: unknown;
};

/**
 * Recolecta referencias sensibles presentes (no vacías) en un documento.
 */
export function collectSensitiveStorageReferences(
  data: Record<string, unknown>,
): SensitiveStorageReference[] {
  const refs: SensitiveStorageReference[] = [];

  for (const field of SENSITIVE_STORAGE_FIELD_KEYS) {
    const value = data[field];
    if (value === null || value === undefined) {
      continue;
    }

    if (typeof value === "string" && value.trim().length === 0) {
      continue;
    }

    refs.push({ field, value });
  }

  return refs;
}

/**
 * Indica si el documento declara al menos una referencia sensible no vacía.
 */
export function hasSensitiveStorageReferences(data: Record<string, unknown>): boolean {
  return collectSensitiveStorageReferences(data).length > 0;
}
