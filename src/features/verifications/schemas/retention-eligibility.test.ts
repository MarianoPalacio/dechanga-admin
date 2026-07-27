/**
 * Pruebas Gate 3.5: elegibilidad, parseo borrable y campos sensibles.
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  computeRetentionCutoffUtc,
  evaluateRetentionEligibility,
  parseOlderThanDays,
} from "./retention-eligibility";
import { resolveDeletableStorageObject } from "./resolve-deletable-storage-object";
import {
  collectSensitiveStorageReferences,
  hasSensitiveStorageReferences,
} from "./sensitive-storage-fields";

const BUCKET = "de-changa-2nz6ur.appspot.com";

describe("parseOlderThanDays", () => {
  it("rechaza cero y negativos vía fallback", () => {
    assert.equal(parseOlderThanDays(0), 3);
    assert.equal(parseOlderThanDays(-1), 3);
    assert.equal(parseOlderThanDays(5), 5);
  });
});

describe("evaluateRetentionEligibility", () => {
  const now = new Date("2026-07-24T15:00:00.000Z");
  const cutoff = computeRetentionCutoffUtc(now, 3);

  it("pending_review no elegible", () => {
    assert.equal(
      evaluateRetentionEligibility(
        {
          status: "pending_review",
          reviewed_at: new Date("2026-07-01T00:00:00.000Z"),
          selfie_path: "users/u/a.jpg",
        },
        cutoff,
      ),
      "pending_or_unknown_status",
    );
  });

  it("approved menor a 3 días no elegible", () => {
    assert.equal(
      evaluateRetentionEligibility(
        {
          status: "approved",
          reviewed_at: new Date("2026-07-23T00:00:00.000Z"),
          selfie_path: "users/u/a.jpg",
        },
        cutoff,
      ),
      "too_recent",
    );
  });

  it("rejected menor a 3 días no elegible", () => {
    assert.equal(
      evaluateRetentionEligibility(
        {
          status: "rejected",
          reviewed_at: new Date("2026-07-22T16:00:00.000Z"),
          dni_photo_path: "users/u/d.jpg",
        },
        cutoff,
      ),
      "too_recent",
    );
  });

  it("approved de 3 días elegible", () => {
    assert.equal(
      evaluateRetentionEligibility(
        {
          status: "approved",
          reviewed_at: new Date("2026-07-21T15:00:00.000Z"),
          selfie_path: "users/uid/selfie.jpg",
        },
        cutoff,
      ),
      "eligible",
    );
  });

  it("rejected mayor a 3 días elegible", () => {
    assert.equal(
      evaluateRetentionEligibility(
        {
          status: "rejected",
          reviewed_at: new Date("2026-07-01T00:00:00.000Z"),
          dni_photo_path: "users/uid/dni.jpg",
        },
        cutoff,
      ),
      "eligible",
    );
  });

  it("sin reviewed_at no elegible", () => {
    assert.equal(
      evaluateRetentionEligibility(
        {
          status: "approved",
          selfie_path: "users/uid/selfie.jpg",
        },
        cutoff,
      ),
      "missing_reviewed_at",
    );
  });

  it("documents_deleted_at existente no elegible", () => {
    assert.equal(
      evaluateRetentionEligibility(
        {
          status: "approved",
          reviewed_at: new Date("2026-07-01T00:00:00.000Z"),
          documents_deleted_at: new Date("2026-07-10T00:00:00.000Z"),
          selfie_path: "users/uid/selfie.jpg",
        },
        cutoff,
      ),
      "already_deleted",
    );
  });

  it("sin referencias sensibles no elegible", () => {
    assert.equal(
      evaluateRetentionEligibility(
        {
          status: "approved",
          reviewed_at: new Date("2026-07-01T00:00:00.000Z"),
        },
        cutoff,
      ),
      "no_sensitive_refs",
    );
  });
});

describe("resolveDeletableStorageObject", () => {
  it("parsea URL Firebase válida", () => {
    const resolved = resolveDeletableStorageObject(
      `https://firebasestorage.googleapis.com/v0/b/${BUCKET}/o/users%2Fuid%2Fselfie.jpg?alt=media&token=fake`,
      BUCKET,
    );
    assert.equal(resolved.status, "ok");
    if (resolved.status === "ok") {
      assert.equal(resolved.bucket, BUCKET);
      assert.equal(resolved.objectPath, "users/uid/selfie.jpg");
    }
  });

  it("parsea gs:// válido", () => {
    const resolved = resolveDeletableStorageObject(`gs://${BUCKET}/users/uid/dni.jpg`, BUCKET);
    assert.equal(resolved.status, "ok");
  });

  it("parsea path relativo válido", () => {
    const resolved = resolveDeletableStorageObject("users/uid/folder/file.jpg", BUCKET);
    assert.equal(resolved.status, "ok");
  });

  it("rechaza URL externa", () => {
    const resolved = resolveDeletableStorageObject("https://example.com/a.jpg", BUCKET);
    assert.equal(resolved.status, "rejected");
  });

  it("rechaza bucket incorrecto", () => {
    const resolved = resolveDeletableStorageObject(
      `gs://other-bucket/users/uid/a.jpg`,
      BUCKET,
    );
    assert.equal(resolved.status, "rejected");
    if (resolved.status === "rejected") {
      assert.equal(resolved.reason, "bucket_mismatch");
    }
  });

  it("rechaza path vacío", () => {
    assert.equal(resolveDeletableStorageObject("   ", BUCKET).status, "empty");
  });

  it("rechaza path fuera del prefijo", () => {
    const resolved = resolveDeletableStorageObject("public/file.jpg", BUCKET);
    assert.equal(resolved.status, "rejected");
  });

  it("rechaza traversal", () => {
    const resolved = resolveDeletableStorageObject("users/../secret.jpg", BUCKET);
    assert.equal(resolved.status, "rejected");
  });
});

describe("sensitive storage fields", () => {
  it("recolecta campos canónicos incluyendo dorso", () => {
    const refs = collectSensitiveStorageReferences({
      selfie_path: "users/a/s.jpg",
      dni_photo_path: "users/a/d.jpg",
      dni_back_path: "users/a/back.jpg",
      other: "x",
    });
    assert.equal(refs.length, 3);
    assert.ok(refs.some((ref) => ref.field === "dni_back_path"));
    assert.equal(hasSensitiveStorageReferences({ selfie_path: "" }), false);
  });

  it("retención incluye dorso aunque falte selfie", () => {
    assert.equal(
      hasSensitiveStorageReferences({
        dni_photo_path: "users/a/front.jpg",
        dni_back_path: "users/a/back.jpg",
      }),
      true,
    );
  });
});
