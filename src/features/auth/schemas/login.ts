/**
 * Esquema de validación del formulario de login.
 * En modo mock solo valida forma; no autentica contra Firebase.
 */

import { z } from "zod";

export const loginFormSchema = z.object({
  email: z.email("Ingresá un email válido."),
  password: z.string().min(1, "Ingresá una contraseña."),
});
