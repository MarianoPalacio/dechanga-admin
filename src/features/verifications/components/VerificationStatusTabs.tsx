/**
 * Pestañas de estado del historial de verificaciones (links GET).
 */

import Link from "next/link";

import {
  buildVerificationsHref,
  formatVerificationStatusLabel,
  VerificationListStatusFilter,
} from "@/features/verifications/schemas/verification-list-filters";

type VerificationStatusTabsProps = {
  currentStatus: VerificationListStatusFilter;
  q: string;
  dateFrom: string | null;
  dateTo: string | null;
};

const TAB_STATUSES: VerificationListStatusFilter[] = [
  "pending_review",
  "approved",
  "rejected",
  "all",
];

/**
 * Etiqueta de pestaña incluyendo “Todas”.
 */
function tabLabel(status: VerificationListStatusFilter): string {
  if (status === "all") {
    return "Todas";
  }

  return formatVerificationStatusLabel(status);
}

/**
 * Navegación por estado preservando q y fechas.
 */
export function VerificationStatusTabs({
  currentStatus,
  q,
  dateFrom,
  dateTo,
}: VerificationStatusTabsProps) {
  return (
    <nav aria-label="Filtrar por estado" className="flex flex-wrap gap-2">
      {TAB_STATUSES.map((status) => {
        const isActive = status === currentStatus;
        return (
          <Link
            key={status}
            href={buildVerificationsHref({ status, q, dateFrom, dateTo })}
            aria-current={isActive ? "page" : undefined}
            className={
              isActive
                ? "rounded-md border border-blue-300 bg-blue-50 px-3 py-1.5 text-sm font-medium text-blue-800 hover:bg-blue-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2"
                : "rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-900 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2"
            }
          >
            {tabLabel(status)}
          </Link>
        );
      })}
    </nav>
  );
}
