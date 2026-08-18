/**
 * Tests de normalización de jobs y enriquecimiento de propietario.
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  formatJobDeletionLabel,
  normalizeJobDetail,
  normalizeJobListItem,
  parseJobPhotoUrl,
  parseJobProductStatus,
  resolveJobOwnerUserId,
  summarizeJobLocation,
} from "./normalize-job";

const ownerUserId = "abcdefghijklmnopqrstuvwx1234";

/**
 * Documento jobs mínimo de prueba.
 */
function sampleJobData(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    title: "Pintar departamento",
    description: "Necesito pintar dos ambientes.",
    status: "pending",
    is_deleted: false,
    isTaken: false,
    created_by: ownerUserId,
    contractor_id: ownerUserId,
    contractor_name: "Ana Contratista",
    created_at: new Date("2026-08-01T12:00:00.000Z"),
    budget: 15000,
    category: ["Pintura"],
    job_neighborhood: "Palermo",
    formated_address: { city: "CABA", name: "Palermo" },
    job_photo: "https://firebasestorage.googleapis.com/v0/b/demo/o/photo.jpg",
    ...overrides,
  };
}

describe("parseJobProductStatus", () => {
  it("acepta estados reales", () => {
    assert.equal(parseJobProductStatus("pending"), "pending");
    assert.equal(parseJobProductStatus("rejected"), "rejected");
    assert.equal(parseJobProductStatus("finished"), "finished");
  });

  it("no inventa paused ni cancelled", () => {
    assert.equal(parseJobProductStatus("paused"), "unknown");
    assert.equal(parseJobProductStatus("cancelled"), "unknown");
  });
});

describe("normalizeJobListItem", () => {
  it("completa propietario existente", () => {
    const item = normalizeJobListItem(
      { id: "jobabcdefghijklmnopqr", data: sampleJobData() },
      {
        data: {
          display_name: "Ana Pérez",
          email: "ana@example.com",
        },
      },
    );
    assert.ok(item);
    assert.equal(item?.title, "Pintar departamento");
    assert.equal(item?.ownerDisplayName, "Ana Pérez");
    assert.equal(item?.ownerMissing, false);
    assert.equal(item?.isDeleted, false);
    assert.equal(item?.status, "pending");
  });

  it("tolera owner inexistente y usa contractor_name", () => {
    const item = normalizeJobListItem(
      { id: "jobabcdefghijklmnopqr", data: sampleJobData() },
      { data: null },
    );
    assert.ok(item);
    assert.equal(item?.ownerMissing, true);
    assert.equal(item?.ownerDisplayName, "Ana Contratista");
  });
});

describe("normalizeJobDetail", () => {
  it("arma detalle de moderación", () => {
    const detail = normalizeJobDetail(
      { id: "jobabcdefghijklmnopqr", data: sampleJobData() },
      { data: { display_name: "Ana Pérez", email: "ana@example.com" } },
    );
    assert.ok(detail);
    assert.equal(detail?.description, "Necesito pintar dos ambientes.");
    assert.deepEqual(detail?.categories, ["Pintura"]);
    assert.equal(detail?.budgetAmount, 15000);
    assert.equal(detail?.locationSummary, "Palermo · CABA");
    assert.equal(detail?.ownerEmail, "ana@example.com");
    assert.equal(detail?.canDeleteAdministratively, true);
  });

  it("marca email ausente y no permite borrar finished", () => {
    const withoutEmail = normalizeJobDetail(
      { id: "jobabcdefghijklmnopqr", data: sampleJobData() },
      { data: { display_name: "Ana Pérez", email: "   " } },
    );
    assert.equal(withoutEmail?.ownerEmail, null);

    const finished = normalizeJobDetail(
      { id: "jobabcdefghijklmnopqr", data: sampleJobData({ status: "finished", isTaken: true }) },
      { data: { email: "ana@example.com" } },
    );
    assert.equal(finished?.canDeleteAdministratively, false);
  });
});

describe("resolveJobOwnerUserId / photo / location / deletion label", () => {
  it("resuelve created_by", () => {
    assert.equal(resolveJobOwnerUserId(sampleJobData()), ownerUserId);
  });

  it("acepta https y rechaza javascript", () => {
    assert.ok(parseJobPhotoUrl("https://firebasestorage.googleapis.com/v0/b/x/o/a.jpg"));
    assert.equal(parseJobPhotoUrl("javascript:alert(1)"), null);
    assert.equal(parseJobPhotoUrl(""), null);
  });

  it("resume ubicación sin address completo", () => {
    const summary = summarizeJobLocation(sampleJobData({ address: "Calle Falsa 123" }));
    assert.equal(summary?.includes("Calle Falsa"), false);
    assert.match(summary ?? "", /Palermo/);
  });

  it("etiqueta is_deleted", () => {
    assert.equal(formatJobDeletionLabel(true), "Eliminada");
    assert.equal(formatJobDeletionLabel(false), "Visible");
  });
});
