/**
 * Pruebas del servicio de retención con puerto de consulta mock (sin Firestore real).
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";

import type { RetentionCandidateQueryPort } from "../schemas/retention-candidate-query";
import { deleteExpiredVerificationDocuments } from "./delete-expired-verification-documents";

describe("deleteExpiredVerificationDocuments pagination", () => {
  const bucket = "demo.appspot.com";
  const now = new Date("2026-07-24T15:00:00.000Z");

  it("procesa elegibles antiguos aunque el lote incluya ya eliminados (filtro en memoria)", async () => {
    // El puerto ya simula query reviewed_at <= cutoff: solo docs antiguos.
    const alreadyDeleted = {
      id: "deleted-old",
      userId: "u1",
      data: {
        status: "approved" as const,
        reviewed_at: new Date("2026-07-01T00:00:00.000Z"),
        documents_deleted_at: new Date("2026-07-10T00:00:00.000Z"),
        selfie_path: `gs://${bucket}/users/u1/s.jpg`,
      },
    };
    const eligible = {
      id: "eligible-old",
      userId: "u2",
      data: {
        status: "approved" as const,
        reviewed_at: new Date("2026-07-01T00:00:00.000Z"),
        selfie_path: `gs://${bucket}/users/u2/s.jpg`,
      },
    };

    const candidateQuery: RetentionCandidateQueryPort = {
      async fetchPage(params) {
        if (params.status !== "approved") {
          return { documents: [], nextCursor: null };
        }
        return { documents: [alreadyDeleted, eligible], nextCursor: null };
      },
    };

    let storageCalls = 0;
    const summary = await deleteExpiredVerificationDocuments({
      dryRun: true,
      now,
      olderThanDays: 3,
      limit: 50,
      expectedBucket: bucket,
      candidateQuery,
      storage: {
        async deleteObject() {
          storageCalls += 1;
          return "deleted";
        },
      },
    });

    assert.equal(storageCalls, 0);
    assert.equal(summary.evaluated, 2);
    assert.equal(summary.eligible, 1);
    assert.equal(summary.skipped, 1);
    assert.equal(summary.storageDeleted, 1);
    assert.equal(summary.markedDeleted, 1);
    assert.equal(summary.hasMore, false);
  });

  it("dry-run con múltiples páginas no escribe Storage y reporta hasMore bajo tope", async () => {
    const makeDoc = (id: string) => ({
      id,
      userId: "u",
      data: {
        status: "approved" as const,
        reviewed_at: new Date("2026-07-01T00:00:00.000Z"),
        selfie_path: `gs://${bucket}/users/u/${id}.jpg`,
      },
    });

    const all = Array.from({ length: 30 }, (_, index) => makeDoc(`v-${index}`));

    const candidateQuery: RetentionCandidateQueryPort = {
      async fetchPage(params) {
        if (params.status !== "approved") {
          return { documents: [], nextCursor: null };
        }
        const start = typeof params.cursor === "number" ? params.cursor : 0;
        const slice = all.slice(start, start + params.pageSize);
        const next = start + slice.length;
        return {
          documents: slice,
          nextCursor: next < all.length ? next : null,
        };
      },
    };

    let storageCalls = 0;
    const summary = await deleteExpiredVerificationDocuments({
      dryRun: true,
      now,
      olderThanDays: 3,
      limit: 10,
      maxDocumentsPerRun: 25,
      expectedBucket: bucket,
      candidateQuery,
      storage: {
        async deleteObject() {
          storageCalls += 1;
          return "deleted";
        },
      },
    });

    assert.equal(storageCalls, 0);
    assert.equal(summary.evaluated, 25);
    assert.equal(summary.eligible, 25);
    assert.equal(summary.markedDeleted, 25);
    assert.equal(summary.hasMore, true);
    assert.ok(summary.pagesFetched >= 3);
  });
});
