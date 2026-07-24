/**
 * Pruebas de parseo de referencias Storage (sin valores reales sensibles).
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { parseStorageObjectRef } from "./parse-storage-ref";

describe("parseStorageObjectRef", () => {
  it("detecta vacío", () => {
    assert.equal(parseStorageObjectRef(null).kind, "empty");
    assert.equal(parseStorageObjectRef("").kind, "empty");
  });

  it("parsea URL de Firebase Storage download", () => {
    const parsed = parseStorageObjectRef(
      "https://firebasestorage.googleapis.com/v0/b/demo-bucket/o/users%2Fabc%2Fselfie.jpg?alt=media&token=fake",
    );
    assert.equal(parsed.kind, "firebase_download_url");
    if (parsed.kind === "firebase_download_url") {
      assert.equal(parsed.bucket, "demo-bucket");
      assert.equal(parsed.objectPath, "users/abc/selfie.jpg");
    }
  });

  it("parsea gs://", () => {
    const parsed = parseStorageObjectRef("gs://demo-bucket/users/abc/dni.jpg");
    assert.equal(parsed.kind, "gs_uri");
    if (parsed.kind === "gs_uri") {
      assert.equal(parsed.bucket, "demo-bucket");
      assert.equal(parsed.objectPath, "users/abc/dni.jpg");
    }
  });

  it("rechaza referencias inválidas", () => {
    assert.equal(parseStorageObjectRef(42).kind, "unsupported");
    assert.equal(parseStorageObjectRef("https://example.com/file.jpg").kind, "unsupported");
    assert.equal(parseStorageObjectRef("users/../secret").kind, "unsupported");
  });
});
