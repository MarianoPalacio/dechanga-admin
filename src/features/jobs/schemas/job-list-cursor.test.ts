/**
 * Tests de cursor y paginación del listado de jobs.
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  JOB_LIST_PAGE_SIZE,
  buildJobsNextPageHref,
  isValidJobDocumentId,
  parseJobListCursor,
  sliceJobListPage,
} from "./job-list-cursor";

describe("isValidJobDocumentId / parseJobListCursor", () => {
  it("acepta ids típicos de Firestore", () => {
    assert.equal(isValidJobDocumentId("abcDEF1234567890wxyz"), true);
    assert.equal(parseJobListCursor("abcDEF1234567890wxyz"), "abcDEF1234567890wxyz");
  });

  it("rechaza cursor vacío, array inválido o path traversal", () => {
    assert.equal(parseJobListCursor(undefined), null);
    assert.equal(parseJobListCursor(""), null);
    assert.equal(parseJobListCursor("../jobs"), null);
    assert.equal(isValidJobDocumentId("short"), false);
  });
});

describe("sliceJobListPage", () => {
  it("pagina con hasMore y nextCursor del último visible", () => {
    const fetched = Array.from({ length: JOB_LIST_PAGE_SIZE + 1 }, (_, index) => ({
      id: `job${String(index).padStart(17, "0")}`,
    }));
    const page = sliceJobListPage(fetched, JOB_LIST_PAGE_SIZE);
    assert.equal(page.items.length, JOB_LIST_PAGE_SIZE);
    assert.equal(page.hasMore, true);
    assert.equal(page.nextCursor, fetched[JOB_LIST_PAGE_SIZE - 1]?.id);
  });

  it("última página sin cursor siguiente", () => {
    const page = sliceJobListPage([{ id: "jobabcdefghijklmnopqr" }], JOB_LIST_PAGE_SIZE);
    assert.equal(page.hasMore, false);
    assert.equal(page.nextCursor, null);
  });
});

describe("buildJobsNextPageHref", () => {
  it("arma query cursor", () => {
    assert.equal(
      buildJobsNextPageHref("jobabcdefghijklmnopqr"),
      "/jobs?cursor=jobabcdefghijklmnopqr",
    );
    assert.equal(buildJobsNextPageHref(null), null);
  });
});
