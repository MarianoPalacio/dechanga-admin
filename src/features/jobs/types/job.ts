/**
 * Tipos del dominio administrativo de publicaciones (colección Firestore jobs).
 * No introduce estados móviles nuevos: status sigue siendo el de la app.
 */

/** Estados reales auditados en jobs.status. */
export const JOB_PRODUCT_STATUSES = ["pending", "rejected", "finished"] as const;

export type JobProductStatus = (typeof JOB_PRODUCT_STATUSES)[number];

/** Asunto único permitido en mailto de contacto. */
export const JOB_CONTACT_EMAIL_SUBJECT = "Revisión de publicación en DeChanga";

/** Fila del listado /jobs. */
export type JobListItem = {
  id: string;
  title: string;
  createdAt: Date | null;
  status: JobProductStatus | "unknown";
  isDeleted: boolean;
  ownerUserId: string | null;
  ownerDisplayName: string;
  ownerMissing: boolean;
};

/** Detalle /jobs/[id] para moderación (sin DNI ni verificaciones). */
export type JobDetail = {
  id: string;
  title: string;
  description: string;
  categories: string[];
  createdAt: Date | null;
  budgetAmount: number | null;
  locationSummary: string | null;
  photoUrl: string | null;
  status: JobProductStatus | "unknown";
  isDeleted: boolean;
  isTaken: boolean;
  ownerUserId: string | null;
  ownerDisplayName: string;
  ownerEmail: string | null;
  ownerMissing: boolean;
  canDeleteAdministratively: boolean;
};
