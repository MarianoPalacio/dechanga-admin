/**
 * Esquema del body para crear sesión administrativa desde un ID Token.
 */

import { z } from "zod";

export const createSessionRequestSchema = z.object({
  // Sin trim: un JWT no debe alterarse; espacios accidentales se rechazan vía validación de Firebase.
  idToken: z
    .string()
    .min(1, "El ID Token es obligatorio.")
    .max(4096, "El ID Token excede el tamaño permitido."),
});

export type CreateSessionRequest = z.infer<typeof createSessionRequestSchema>;
