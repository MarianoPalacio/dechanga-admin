/**
 * Pruebas de paginación por cursor de candidatos a retención.
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  iterateRetentionCandidates,
  resolveRetentionMaxDocumentsPerRun,
  resolveRetentionPageSize,
  RetentionCandidateDocument,
  RetentionCandidateQueryPort,
  RetentionReviewedStatus,
} from "./retention-candidate-query";

/**
 * Puerto en memoria: páginas por status ordenadas por reviewed_at.
 */
function createInMemoryCandidatePort(
  byStatus: Record<RetentionReviewedStatus, RetentionCandidateDocument[]>,
): RetentionCandidateQueryPort {
  return {
    async fetchPage(params) {
      const source = byStatus[params.status] ?? [];
      const startIndex =
        typeof params.cursor === "number" && Number.isInteger(params.cursor)
          ? params.cursor
          : 0;
      const slice = source.slice(startIndex, startIndex + params.pageSize);
      const nextIndex = startIndex + slice.length;
      const nextCursor = nextIndex < source.length ? nextIndex : null;
      return { documents: slice, nextCursor };
    },
  };
}

describe("resolveRetentionPageSize / maxDocuments", () => {
  it("acota pageSize y maxDocuments", () => {
    assert.equal(resolveRetentionPageSize(10), 10);
    assert.equal(resolveRetentionPageSize(999), 200);
    assert.equal(resolveRetentionPageSize(0), 50);
    assert.equal(resolveRetentionMaxDocumentsPerRun(100), 100);
    assert.equal(resolveRetentionMaxDocumentsPerRun(99999), 5000);
  });
});

describe("iterateRetentionCandidates", () => {
  const cutoff = new Date("2026-07-21T00:00:00.000Z");

  it("pagina más allá del primer lote y alcanza candidatos antiguos", async () => {
    const recent: RetentionCandidateDocument[] = Array.from({ length: 50 }, (_, index) => ({
      id: `recent-${index}`,
      userId: "u-recent",
      data: {
        status: "approved",
        reviewed_at: new Date("2026-07-20T12:00:00.000Z"),
        selfie_path: "users/u-recent/s.jpg",
      },
    }));
    const oldEligible: RetentionCandidateDocument = {
      id: "old-1",
      userId: "u-old",
      data: {
        status: "approved",
        reviewed_at: new Date("2026-07-01T00:00:00.000Z"),
        selfie_path: "users/u-old/s.jpg",
      },
    };

    const port = createInMemoryCandidatePort({
      approved: [...recent, oldEligible],
      rejected: [],
    });

    const seenIds: string[] = [];
    const result = await iterateRetentionCandidates(
      port,
      {
        cutoff,
        pageSize: 50,
        maxDocumentsPerRun: 200,
        onlyUserId: null,
        statuses: ["approved"],
      },
      (document) => {
        seenIds.push(document.id);
      },
    );

    assert.equal(result.evaluated, 51);
    assert.equal(result.pagesFetched, 2);
    assert.equal(result.hasMore, false);
    assert.ok(seenIds.includes("old-1"));
    assert.equal(seenIds[seenIds.length - 1], "old-1");
  });

  it("recorre approved y rejected", async () => {
    const port = createInMemoryCandidatePort({
      approved: [
        {
          id: "a1",
          userId: "u1",
          data: { status: "approved", reviewed_at: new Date("2026-07-01T00:00:00.000Z") },
        },
      ],
      rejected: [
        {
          id: "r1",
          userId: "u2",
          data: { status: "rejected", reviewed_at: new Date("2026-07-02T00:00:00.000Z") },
        },
      ],
    });

    const seenIds: string[] = [];
    const result = await iterateRetentionCandidates(
      port,
      { cutoff, pageSize: 10, maxDocumentsPerRun: 100, onlyUserId: null },
      (document) => {
        seenIds.push(document.id);
      },
    );

    assert.deepEqual(seenIds, ["a1", "r1"]);
    assert.equal(result.hasMore, false);
    assert.equal(result.pagesFetched, 2);
  });

  it("respeta maxDocumentsPerRun y señala hasMore", async () => {
    const many: RetentionCandidateDocument[] = Array.from({ length: 120 }, (_, index) => ({
      id: `d-${index}`,
      userId: "u",
      data: { status: "approved", reviewed_at: new Date("2026-07-01T00:00:00.000Z") },
    }));

    const port = createInMemoryCandidatePort({
      approved: many,
      rejected: [
        {
          id: "rejected-left",
          userId: "u3",
          data: { status: "rejected", reviewed_at: new Date("2026-07-01T00:00:00.000Z") },
        },
      ],
    });

    let processed = 0;
    const result = await iterateRetentionCandidates(
      port,
      { cutoff, pageSize: 50, maxDocumentsPerRun: 100, onlyUserId: null },
      () => {
        processed += 1;
      },
    );

    assert.equal(processed, 100);
    assert.equal(result.evaluated, 100);
    assert.equal(result.hasMore, true);
  });

  it("pasa cutoff y pageSize al puerto de consulta", async () => {
    const calls: Array<{ status: string; pageSize: number; cutoffIso: string }> = [];
    const port: RetentionCandidateQueryPort = {
      async fetchPage(params) {
        calls.push({
          status: params.status,
          pageSize: params.pageSize,
          cutoffIso: params.cutoff.toISOString(),
        });
        return { documents: [], nextCursor: null };
      },
    };

    await iterateRetentionCandidates(
      port,
      {
        cutoff,
        pageSize: 25,
        maxDocumentsPerRun: 100,
        onlyUserId: null,
        statuses: ["approved", "rejected"],
      },
      () => undefined,
    );

    assert.equal(calls.length, 2);
    assert.equal(calls[0]?.pageSize, 25);
    assert.equal(calls[0]?.cutoffIso, cutoff.toISOString());
    assert.equal(calls[0]?.status, "approved");
    assert.equal(calls[1]?.status, "rejected");
  });
});
