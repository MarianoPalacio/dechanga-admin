/**
 * Pruebas unitarias de normalización de verificaciones (sin emular Firestore).
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  buildUserDisplayName,
  formatDateTimeInArgentina,
  normalizePendingVerification,
  parseVerificationStatus,
  resolveSubmittedAt,
  toSafeDate,
} from "./normalize-verification";

describe("toSafeDate", () => {
  it("acepta Date válida", () => {
    const date = new Date("2026-07-24T15:34:00.000Z");
    assert.equal(toSafeDate(date)?.toISOString(), date.toISOString());
  });

  it("acepta objetos con toDate()", () => {
    const date = new Date("2026-07-24T15:34:00.000Z");
    assert.equal(toSafeDate({ toDate: () => date })?.toISOString(), date.toISOString());
  });

  it("devuelve null ante valores inválidos", () => {
    assert.equal(toSafeDate(null), null);
    assert.equal(toSafeDate(undefined), null);
    assert.equal(toSafeDate("no-es-fecha"), null);
    assert.equal(toSafeDate({}), null);
  });
});

describe("parseVerificationStatus", () => {
  it("acepta status documentados", () => {
    assert.equal(parseVerificationStatus("pending_review"), "pending_review");
    assert.equal(parseVerificationStatus("approved"), "approved");
    assert.equal(parseVerificationStatus("rejected"), "rejected");
  });

  it("rechaza status inválidos", () => {
    assert.equal(parseVerificationStatus("pending"), null);
    assert.equal(parseVerificationStatus(1), null);
    assert.equal(parseVerificationStatus(undefined), null);
  });
});

describe("formatDateTimeInArgentina", () => {
  it("formatea en es-AR con zona Buenos Aires", () => {
    const date = new Date("2026-07-24T15:34:00.000Z");
    const formatted = formatDateTimeInArgentina(date);
    // 15:34 UTC = 12:34 en America/Argentina/Buenos_Aires (UTC-3)
    assert.match(formatted, /24\/07\/2026/);
    assert.match(formatted, /12:34/);
  });
});

describe("resolveSubmittedAt", () => {
  it("prioriza submitted_at sobre createTime", () => {
    const submitted = new Date("2026-07-20T10:00:00.000Z");
    const created = new Date("2026-07-19T10:00:00.000Z");
    const resolved = resolveSubmittedAt({
      submittedAt: submitted,
      createdAt: null,
      privacyAcceptedAt: null,
      termsAcceptedAt: null,
      documentCreateTime: created,
    });
    assert.equal(resolved?.toISOString(), submitted.toISOString());
  });
});

describe("normalizePendingVerification", () => {
  it("omite documentos con status inválido", () => {
    const result = normalizePendingVerification(
      {
        id: "v1",
        data: { status: "pending", uid: "u1" },
        documentCreateTime: null,
      },
      { data: null },
    );
    assert.equal(result, null);
  });

  it("omite documentos sin uid", () => {
    const result = normalizePendingVerification(
      {
        id: "v1",
        data: { status: "pending_review" },
        documentCreateTime: null,
      },
      { data: null },
    );
    assert.equal(result, null);
  });

  it("tolera campos faltantes y arma fila mínima", () => {
    const result = normalizePendingVerification(
      {
        id: "v1",
        data: { status: "pending_review", uid: "user-abc" },
        documentCreateTime: new Date("2026-07-24T15:34:00.000Z"),
      },
      { data: null },
    );

    assert.ok(result);
    assert.equal(result.id, "v1");
    assert.equal(result.userId, "user-abc");
    assert.equal(result.status, "pending_review");
    assert.equal(result.displayName, "Usuario");
    assert.equal(result.email, null);
    assert.ok(result.submittedAt);
    assert.ok(result.routeId);
  });

  it("completa nombre y email desde users", () => {
    const result = normalizePendingVerification(
      {
        id: "v2",
        data: { status: "pending_review", uid: "user-abc" },
        documentCreateTime: null,
      },
      {
        data: {
          first_name: "Ana",
          last_name: "Pérez",
          email: "ana@example.com",
        },
      },
    );

    assert.ok(result);
    assert.equal(result.displayName, "Ana Pérez");
    assert.equal(result.email, "ana@example.com");
  });
});

describe("buildUserDisplayName", () => {
  it("usa email si no hay nombre", () => {
    assert.equal(
      buildUserDisplayName({
        firstName: "",
        lastName: "",
        displayName: "",
        name: "",
        email: "solo@example.com",
        userId: "u1",
      }),
      "solo@example.com",
    );
  });
});
