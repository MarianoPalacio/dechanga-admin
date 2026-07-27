/**
 * Pruebas de normalización del detalle de verificación.
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { maskDniNumber, parseOptionalBoolean } from "./normalize-verification";
import { normalizeVerificationDetail } from "./normalize-verification-detail";

const missingDocuments = {
  selfie: { slot: "selfie" as const, status: "missing" as const },
  dniFront: { slot: "dni_front" as const, status: "missing" as const },
  dniBack: { slot: "dni_back" as const, status: "missing" as const },
};

describe("maskDniNumber", () => {
  it("enmascara conservando últimos 3 dígitos", () => {
    assert.equal(maskDniNumber("12345678"), "*****678");
  });

  it("devuelve null ante vacío", () => {
    assert.equal(maskDniNumber(""), null);
    assert.equal(maskDniNumber(null), null);
  });
});

describe("parseOptionalBoolean", () => {
  it("acepta booleanos reales", () => {
    assert.equal(parseOptionalBoolean(true), true);
    assert.equal(parseOptionalBoolean(false), false);
    assert.equal(parseOptionalBoolean("true"), null);
  });
});

describe("normalizeVerificationDetail", () => {
  it("arma detalle con campos auditados y usuario", () => {
    const detail = normalizeVerificationDetail(
      {
        id: "verif1234567890abcd",
        data: {
          uid: "userUid123456789012345678",
          status: "pending_review",
          dni_number: "30111222",
          privacy_accepted: true,
          terms_accepted: true,
          privacy_accepted_at: new Date("2026-07-20T15:00:00.000Z"),
          terms_accepted_at: new Date("2026-07-20T15:00:00.000Z"),
        },
        documentCreateTime: new Date("2026-07-20T14:00:00.000Z"),
      },
      {
        exists: true,
        data: {
          display_name: "Ana Pérez",
          email: "ana@example.com",
        },
      },
      missingDocuments,
      "userUid123456789012345678",
    );

    assert.ok(detail);
    assert.equal(detail.status, "pending_review");
    assert.equal(detail.displayName, "Ana Pérez");
    assert.equal(detail.email, "ana@example.com");
    assert.equal(detail.maskedDni, "*****222");
    assert.equal(detail.privacyAccepted, true);
    assert.equal(detail.userMissing, false);
    assert.ok(detail.routeId);
  });

  it("tolera usuario faltante y status desconocido", () => {
    const detail = normalizeVerificationDetail(
      {
        id: "verif1234567890abcd",
        data: {
          uid: "userUid123456789012345678",
          status: "weird_status",
        },
        documentCreateTime: null,
      },
      { exists: false, data: null },
      missingDocuments,
      "userUid123456789012345678",
    );

    assert.ok(detail);
    assert.equal(detail.status, "unknown");
    assert.equal(detail.userMissing, true);
    assert.equal(detail.maskedDni, null);
    assert.equal(detail.dateOfBirth, null);
  });

  it("incluye auditoría solo cuando hay valores", () => {
    const detail = normalizeVerificationDetail(
      {
        id: "verif1234567890abcd",
        data: {
          uid: "userUid123456789012345678",
          status: "approved",
          reviewed_at: new Date("2026-07-21T12:00:00.000Z"),
          reviewed_by: "admin-uid",
        },
        documentCreateTime: null,
      },
      { exists: true, data: { name: "Usuario" } },
      missingDocuments,
      "userUid123456789012345678",
    );

    assert.ok(detail);
    assert.equal(detail.status, "approved");
    assert.equal(detail.reviewedBy, "admin-uid");
    assert.ok(detail.reviewedAt);
  });

  it("expone documentsDeletedAt y slots deleted_by_policy para UI de retención", () => {
    const deletedAt = new Date("2026-07-22T10:00:00.000Z");
    const detail = normalizeVerificationDetail(
      {
        id: "verif1234567890abcd",
        data: {
          uid: "userUid123456789012345678",
          status: "approved",
          documents_deleted_at: deletedAt,
          reviewed_at: new Date("2026-07-18T12:00:00.000Z"),
          reviewed_by: "admin-uid",
          review_notes: null,
        },
        documentCreateTime: null,
      },
      { exists: true, data: { name: "Usuario" } },
      {
        selfie: { slot: "selfie", status: "deleted_by_policy" },
        dniFront: { slot: "dni_front", status: "deleted_by_policy" },
        dniBack: { slot: "dni_back", status: "deleted_by_policy" },
      },
      "userUid123456789012345678",
    );

    assert.ok(detail);
    assert.ok(detail.documentsDeletedAt);
    assert.equal(detail.documentsDeletedAt.getTime(), deletedAt.getTime());
    assert.equal(detail.documents[0]?.status, "deleted_by_policy");
    assert.equal(detail.documents[1]?.status, "deleted_by_policy");
    assert.equal(detail.documents[2]?.slot, "dni_back");
    assert.equal(detail.documents[2]?.status, "deleted_by_policy");
  });

  it("incluye dorso disponible cuando hay Signed URL de dni_back_path", () => {
    const expiresAt = new Date("2026-07-24T16:05:00.000Z");
    const detail = normalizeVerificationDetail(
      {
        id: "verif1234567890abcd",
        data: {
          uid: "userUid123456789012345678",
          status: "pending_review",
          dni_photo_path: "users/u/frente.jpg",
          dni_back_path: "users/u/dorso.jpg",
          selfie_path: "users/u/selfie.jpg",
        },
        documentCreateTime: null,
      },
      { exists: true, data: { name: "Usuario" } },
      {
        selfie: {
          slot: "selfie",
          status: "available",
          signedUrl: "https://signed.example/selfie",
          expiresAt,
        },
        dniFront: {
          slot: "dni_front",
          status: "available",
          signedUrl: "https://signed.example/front",
          expiresAt,
        },
        dniBack: {
          slot: "dni_back",
          status: "available",
          signedUrl: "https://signed.example/back",
          expiresAt,
        },
      },
      "userUid123456789012345678",
    );

    assert.ok(detail);
    const back = detail.documents.find((document) => document.slot === "dni_back");
    assert.ok(back);
    assert.equal(back.status, "available");
    if (back.status === "available") {
      assert.equal(back.signedUrl, "https://signed.example/back");
    }
  });

  it("detalle antiguo sin dorso deja slot dni_back como missing", () => {
    const detail = normalizeVerificationDetail(
      {
        id: "verif1234567890abcd",
        data: {
          uid: "userUid123456789012345678",
          status: "pending_review",
          dni_photo_path: "users/u/frente.jpg",
          selfie_path: "users/u/selfie.jpg",
        },
        documentCreateTime: null,
      },
      { exists: true, data: { name: "Usuario" } },
      {
        selfie: { slot: "selfie", status: "missing" },
        dniFront: { slot: "dni_front", status: "missing" },
        dniBack: { slot: "dni_back", status: "missing" },
      },
      "userUid123456789012345678",
    );

    assert.ok(detail);
    assert.equal(detail.documents[2]?.slot, "dni_back");
    assert.equal(detail.documents[2]?.status, "missing");
  });
});
