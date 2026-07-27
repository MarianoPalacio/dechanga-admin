/**
 * Pruebas de selección de referencias de documentos (incluye dorso canónico).
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  areVerificationDocumentsDeleted,
  createDeletedByPolicyDocumentViews,
  resolveVerificationDocumentRawReferences,
} from "./resolve-verification-document-refs";

describe("resolveVerificationDocumentRawReferences", () => {
  it("detalle con dni_back_path canónico", () => {
    const refs = resolveVerificationDocumentRawReferences({
      selfie_path: "users/u1/selfie.jpg",
      dni_photo_path: "users/u1/frente.jpg",
      dni_back_path: "users/u1/dorso.jpg",
    });

    assert.equal(refs.selfie, "users/u1/selfie.jpg");
    assert.equal(refs.dniFront, "users/u1/frente.jpg");
    assert.equal(refs.dniBack, "users/u1/dorso.jpg");
  });

  it("detalle antiguo sin dni_back_path deja dorso vacío", () => {
    const refs = resolveVerificationDocumentRawReferences({
      selfie_path: "users/u1/selfie.jpg",
      dni_photo_path: "users/u1/frente.jpg",
    });

    assert.equal(refs.dniBack, undefined);
  });

  it("tolera null en dorso como ausente", () => {
    const refs = resolveVerificationDocumentRawReferences({
      dni_photo_path: "users/u1/frente.jpg",
      dni_back_path: null,
      selfie_path: "users/u1/selfie.jpg",
    });

    assert.equal(refs.dniBack == null, true);
  });

  it("usa alias legacy de dorso solo si falta el canónico", () => {
    const refs = resolveVerificationDocumentRawReferences({
      dni_dorso_path: "users/u1/legacy-back.jpg",
    });

    assert.equal(refs.dniBack, "users/u1/legacy-back.jpg");
  });

  it("prioriza dni_back_path sobre aliases", () => {
    const refs = resolveVerificationDocumentRawReferences({
      dni_back_path: "users/u1/canonical-back.jpg",
      dni_dorso_path: "users/u1/legacy-back.jpg",
    });

    assert.equal(refs.dniBack, "users/u1/canonical-back.jpg");
  });
});

describe("areVerificationDocumentsDeleted / deleted_by_policy", () => {
  it("documentación eliminada no debe firmarse", () => {
    assert.equal(areVerificationDocumentsDeleted(new Date("2026-07-22T00:00:00.000Z")), true);
    assert.equal(areVerificationDocumentsDeleted(undefined), false);
    assert.equal(areVerificationDocumentsDeleted(null), false);

    const views = createDeletedByPolicyDocumentViews();
    assert.equal(views.dniBack.slot, "dni_back");
    assert.equal(views.dniBack.status, "deleted_by_policy");
    assert.equal(views.dniFront.status, "deleted_by_policy");
    assert.equal(views.selfie.status, "deleted_by_policy");
  });
});
