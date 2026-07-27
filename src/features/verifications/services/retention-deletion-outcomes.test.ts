/**
 * Pruebas de orquestación de retención con adapters mock (sin Storage real).
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { resolveDeletableStorageObject } from "../schemas/resolve-deletable-storage-object";
import type { RetentionDeleteObjectResult } from "../services/delete-expired-verification-documents";

/**
 * Simula el resultado de borrar un set de refs como haría el servicio.
 */
function simulateDeletionPass(params: {
  refs: unknown[];
  expectedBucket: string;
  deleteImpl: (bucket: string, path: string) => RetentionDeleteObjectResult;
}): {
  canMarkDeleted: boolean;
  deleted: number;
  alreadyGone: number;
  invalid: number;
  errors: number;
} {
  let deleted = 0;
  let alreadyGone = 0;
  let invalid = 0;
  let errors = 0;

  for (const value of params.refs) {
    const resolved = resolveDeletableStorageObject(value, params.expectedBucket);
    if (resolved.status === "empty") {
      continue;
    }
    if (resolved.status === "rejected") {
      invalid += 1;
      continue;
    }

    const result = params.deleteImpl(resolved.bucket, resolved.objectPath);
    if (result === "deleted") {
      deleted += 1;
    } else if (result === "already_gone") {
      alreadyGone += 1;
    } else if (result === "error") {
      errors += 1;
    } else {
      invalid += 1;
    }
  }

  return {
    canMarkDeleted: invalid === 0 && errors === 0,
    deleted,
    alreadyGone,
    invalid,
    errors,
  };
}

describe("retention deletion outcomes", () => {
  const bucket = "demo.appspot.com";

  it("object-not-found es idempotente y permite marcar", () => {
    const result = simulateDeletionPass({
      expectedBucket: bucket,
      refs: [`gs://${bucket}/users/u1/selfie.jpg`],
      deleteImpl: () => "already_gone",
    });
    assert.equal(result.alreadyGone, 1);
    assert.equal(result.canMarkDeleted, true);
  });

  it("error temporal no permite marcar", () => {
    const result = simulateDeletionPass({
      expectedBucket: bucket,
      refs: [`gs://${bucket}/users/u1/selfie.jpg`],
      deleteImpl: () => "error",
    });
    assert.equal(result.errors, 1);
    assert.equal(result.canMarkDeleted, false);
  });

  it("éxito permite marcar", () => {
    const result = simulateDeletionPass({
      expectedBucket: bucket,
      refs: [
        `gs://${bucket}/users/u1/selfie.jpg`,
        `gs://${bucket}/users/u1/dni.jpg`,
      ],
      deleteImpl: () => "deleted",
    });
    assert.equal(result.deleted, 2);
    assert.equal(result.canMarkDeleted, true);
  });

  it("retención incluye dorso del DNI", () => {
    const result = simulateDeletionPass({
      expectedBucket: bucket,
      refs: [
        `gs://${bucket}/users/u1/selfie.jpg`,
        `gs://${bucket}/users/u1/frente.jpg`,
        `gs://${bucket}/users/u1/dorso.jpg`,
      ],
      deleteImpl: () => "deleted",
    });
    assert.equal(result.deleted, 3);
    assert.equal(result.canMarkDeleted, true);
  });

  it("error en el borrado del dorso impide marcar documents_deleted_at", () => {
    const result = simulateDeletionPass({
      expectedBucket: bucket,
      refs: [
        `gs://${bucket}/users/u1/selfie.jpg`,
        `gs://${bucket}/users/u1/frente.jpg`,
        `gs://${bucket}/users/u1/dorso.jpg`,
      ],
      deleteImpl: (_bucket, objectPath) =>
        objectPath.endsWith("/dorso.jpg") ? "error" : "deleted",
    });
    assert.equal(result.deleted, 2);
    assert.equal(result.errors, 1);
    assert.equal(result.canMarkDeleted, false);
  });

  it("referencia inválida bloquea marca", () => {
    const result = simulateDeletionPass({
      expectedBucket: bucket,
      refs: ["https://evil.example/a.jpg"],
      deleteImpl: () => "deleted",
    });
    assert.equal(result.invalid, 1);
    assert.equal(result.canMarkDeleted, false);
  });
});
