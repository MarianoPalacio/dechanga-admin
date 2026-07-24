/**
 * Pruebas de filtros y helpers del historial de verificaciones.
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  buildVerificationsHref,
  filterVerificationListItemsByDateRange,
  filterVerificationListItemsByQuery,
  formatVerificationStatusLabel,
  isDateWithinFilterRange,
  normalizeSearchQuery,
  parseVerificationListFilters,
  sortVerificationListItems,
  truncateReviewNotesSummary,
} from "./verification-list-filters";
import {
  normalizeVerificationListItem,
  resolveListDisplayAt,
} from "./normalize-verification-list-item";
import { VerificationListItem } from "@/features/verifications/types/verification";

function sampleItem(
  overrides: Partial<VerificationListItem> & Pick<VerificationListItem, "id" | "status">,
): VerificationListItem {
  return {
    routeId: "route",
    userId: "userUid123456789012345678",
    maskedUserId: "user…5678",
    displayName: "Ana Pérez",
    email: "ana@example.com",
    submittedAt: new Date("2026-07-10T12:00:00.000Z"),
    reviewedAt: null,
    displayAt: new Date("2026-07-10T12:00:00.000Z"),
    reviewedByMasked: null,
    reviewNotesSummary: "Sin observaciones",
    documentsDeleted: false,
    ...overrides,
  };
}

describe("parseVerificationListFilters", () => {
  it("usa pending_review por defecto", () => {
    const parsed = parseVerificationListFilters({});
    assert.equal(parsed.status, "ok");
    assert.equal(parsed.filters.status, "pending_review");
  });

  it("acepta approved, rejected y all", () => {
    assert.equal(parseVerificationListFilters({ status: "approved" }).filters.status, "approved");
    assert.equal(parseVerificationListFilters({ status: "rejected" }).filters.status, "rejected");
    assert.equal(parseVerificationListFilters({ status: "all" }).filters.status, "all");
  });

  it("status inválido vuelve a pending_review", () => {
    assert.equal(parseVerificationListFilters({ status: "pending" }).filters.status, "pending_review");
  });

  it("normaliza búsqueda", () => {
    const parsed = parseVerificationListFilters({ status: "all", q: "  Ana   Pérez  " });
    assert.equal(parsed.filters.q, "Ana Pérez");
  });

  it("acepta rango de fechas válido", () => {
    const parsed = parseVerificationListFilters({
      status: "approved",
      dateFrom: "2026-07-01",
      dateTo: "2026-07-31",
    });
    assert.equal(parsed.status, "ok");
    assert.equal(parsed.filters.dateFrom, "2026-07-01");
  });

  it("detecta rango inválido", () => {
    const parsed = parseVerificationListFilters({
      status: "approved",
      dateFrom: "2026-07-31",
      dateTo: "2026-07-01",
    });
    assert.equal(parsed.status, "invalid_dates");
  });
});

describe("formatVerificationStatusLabel", () => {
  it("traduce estados", () => {
    assert.equal(formatVerificationStatusLabel("pending_review"), "Pendiente");
    assert.equal(formatVerificationStatusLabel("approved"), "Aprobada");
    assert.equal(formatVerificationStatusLabel("rejected"), "Rechazada");
  });
});

describe("truncateReviewNotesSummary", () => {
  it("muestra sin observaciones", () => {
    assert.equal(truncateReviewNotesSummary(null), "Sin observaciones");
    assert.equal(truncateReviewNotesSummary("  "), "Sin observaciones");
  });

  it("trunca textos largos", () => {
    const long = "a".repeat(120);
    const summary = truncateReviewNotesSummary(long, 20);
    assert.ok(summary.endsWith("…"));
    assert.ok(summary.length <= 20);
  });
});

describe("normalizeSearchQuery / date range", () => {
  it("normaliza query", () => {
    assert.equal(normalizeSearchQuery("  Foo  BAR "), "foo bar");
  });

  it("evalúa rango inclusivo", () => {
    const date = new Date("2026-07-15T15:00:00.000Z");
    assert.equal(isDateWithinFilterRange(date, "2026-07-01", "2026-07-31"), true);
    assert.equal(isDateWithinFilterRange(date, "2026-07-20", null), false);
    assert.equal(isDateWithinFilterRange(null, "2026-07-01", null), false);
  });
});

describe("buildVerificationsHref", () => {
  it("arma query segura", () => {
    assert.equal(buildVerificationsHref({ status: "pending_review" }), "/verifications?status=pending_review");
    assert.match(
      buildVerificationsHref({ status: "approved", q: "ana", dateFrom: "2026-07-01" }),
      /status=approved/,
    );
  });
});

describe("resolveListDisplayAt", () => {
  it("prioriza reviewedAt en aprobadas", () => {
    const reviewed = new Date("2026-07-20T12:00:00.000Z");
    const submitted = new Date("2026-07-10T12:00:00.000Z");
    assert.equal(
      resolveListDisplayAt({
        status: "approved",
        submittedAt: submitted,
        reviewedAt: reviewed,
      })?.toISOString(),
      reviewed.toISOString(),
    );
  });

  it("usa submittedAt en pendientes", () => {
    const submitted = new Date("2026-07-10T12:00:00.000Z");
    assert.equal(
      resolveListDisplayAt({
        status: "pending_review",
        submittedAt: submitted,
        reviewedAt: null,
      })?.toISOString(),
      submitted.toISOString(),
    );
  });
});

describe("normalizeVerificationListItem", () => {
  it("tolera usuario incompleto y notas vacías", () => {
    const item = normalizeVerificationListItem(
      {
        id: "verif1234567890abcd",
        data: {
          uid: "userUid123456789012345678",
          status: "rejected",
          reviewed_at: new Date("2026-07-21T12:00:00.000Z"),
          reviewed_by: "adminUid1234567890123456",
          review_notes: "",
        },
        documentCreateTime: null,
      },
      { data: null },
    );

    assert.ok(item);
    assert.equal(item.status, "rejected");
    assert.equal(item.displayName, "Usuario");
    assert.equal(item.reviewNotesSummary, "Sin observaciones");
    assert.ok(item.reviewedByMasked);
    assert.equal(item.documentsDeleted, false);
  });
});

describe("list filters in memory", () => {
  const items = [
    sampleItem({
      id: "1",
      status: "pending_review",
      displayName: "Ana Pérez",
      email: "ana@example.com",
      displayAt: new Date("2026-07-10T12:00:00.000Z"),
    }),
    sampleItem({
      id: "2",
      status: "approved",
      displayName: "Bruno",
      email: "bruno@example.com",
      displayAt: new Date("2026-07-20T12:00:00.000Z"),
    }),
  ];

  it("filtra por búsqueda", () => {
    assert.equal(filterVerificationListItemsByQuery(items, "bruno").length, 1);
    assert.equal(filterVerificationListItemsByQuery(items, "no-match").length, 0);
  });

  it("filtra por fechas", () => {
    assert.equal(
      filterVerificationListItemsByDateRange(items, "2026-07-15", "2026-07-31").length,
      1,
    );
  });

  it("ordena pendientes ASC y revisadas DESC", () => {
    const pendingSorted = sortVerificationListItems(
      [
        sampleItem({
          id: "a",
          status: "pending_review",
          displayAt: new Date("2026-07-20T12:00:00.000Z"),
        }),
        sampleItem({
          id: "b",
          status: "pending_review",
          displayAt: new Date("2026-07-05T12:00:00.000Z"),
        }),
      ],
      "pending_review",
    );
    assert.equal(pendingSorted[0]?.id, "b");

    const approvedSorted = sortVerificationListItems(
      [
        sampleItem({
          id: "a",
          status: "approved",
          displayAt: new Date("2026-07-05T12:00:00.000Z"),
        }),
        sampleItem({
          id: "b",
          status: "approved",
          displayAt: new Date("2026-07-20T12:00:00.000Z"),
        }),
      ],
      "approved",
    );
    assert.equal(approvedSorted[0]?.id, "b");
  });
});
