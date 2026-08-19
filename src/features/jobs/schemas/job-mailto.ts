/**
 * Construcción segura de mailto para contactar al dueño de un job.
 * Sin body; sin SMTP; no persiste el mensaje.
 */

import { z } from "zod";

import { JOB_CONTACT_EMAIL_SUBJECT } from "@/features/jobs/types/job";

const ownerEmailSchema = z.string().trim().email();

/**
 * Indica si el email del propietario se puede usar en mailto.
 */
export function isUsableJobOwnerEmail(email: string | null | undefined): email is string {
  if (!email) {
    return false;
  }

  return ownerEmailSchema.safeParse(email).success;
}

/**
 * Arma mailto:email?subject=... o null si el email no es válido.
 */
export function buildJobOwnerMailtoHref(email: string | null | undefined): string | null {
  if (!isUsableJobOwnerEmail(email)) {
    return null;
  }

  const encodedEmail = encodeURIComponent(email);
  const encodedSubject = encodeURIComponent(JOB_CONTACT_EMAIL_SUBJECT);
  return `mailto:${encodedEmail}?subject=${encodedSubject}`;
}
