/**
 * Pruebas de resolución de referencias Storage para Signed URL (incluye dorso).
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { resolveDocumentStorageRef } from "./resolve-document-storage-ref";

const BUCKET = "de-changa-2nz6ur.appspot.com";

describe("resolveDocumentStorageRef (Signed URL dorso)", () => {
  it("resuelve URL Firebase del dorso como firmable", () => {
    const encoded = encodeURIComponent("users/uid123/dorso.jpg");
    const url = `https://firebasestorage.googleapis.com/v0/b/${BUCKET}/o/${encoded}?alt=media&token=fixture-token`;
    const resolved = resolveDocumentStorageRef(url, BUCKET);

    assert.equal(resolved.status, "ok");
    if (resolved.status === "ok") {
      assert.equal(resolved.bucket, BUCKET);
      assert.equal(resolved.objectPath, "users/uid123/dorso.jpg");
    }
  });

  it("campo ausente o null → empty (sin Signed URL)", () => {
    assert.equal(resolveDocumentStorageRef(undefined, BUCKET).status, "empty");
    assert.equal(resolveDocumentStorageRef(null, BUCKET).status, "empty");
    assert.equal(resolveDocumentStorageRef("", BUCKET).status, "empty");
  });

  it("referencia inválida → unsupported", () => {
    assert.equal(
      resolveDocumentStorageRef("https://evil.example/back.jpg", BUCKET).status,
      "unsupported",
    );
  });

  it("path relativo del dorso con bucket configurado", () => {
    const resolved = resolveDocumentStorageRef("users/uid123/fixture-dni-back.txt", BUCKET);
    assert.equal(resolved.status, "ok");
    if (resolved.status === "ok") {
      assert.equal(resolved.objectPath, "users/uid123/fixture-dni-back.txt");
    }
  });
});
