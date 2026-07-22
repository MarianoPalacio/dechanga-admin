/**
 * Página inicial: redirige al login administrativo.
 */

import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

/**
 * Entrada de la aplicación. No muestra contenido propio en esta etapa.
 */
export default function HomePage() {
  redirect("/login");
}
