/**
 * Health check mínimo de disponibilidad de la aplicación.
 * No expone entorno, Firebase, versiones sensibles ni credenciales.
 */

import { NextResponse } from "next/server";

/**
 * Responde un estado genérico de disponibilidad.
 */
export function GET() {
  return NextResponse.json({
    status: "ok",
  });
}
