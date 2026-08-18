/**
 * Tests de mailto del propietario de un job.
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { JOB_CONTACT_EMAIL_SUBJECT } from "@/features/jobs/types/job";
import { buildJobOwnerMailtoHref, isUsableJobOwnerEmail } from "./job-mailto";

describe("isUsableJobOwnerEmail", () => {
  it("acepta email válido", () => {
    assert.equal(isUsableJobOwnerEmail("ana@example.com"), true);
  });

  it("rechaza ausente, vacío e inválido", () => {
    assert.equal(isUsableJobOwnerEmail(null), false);
    assert.equal(isUsableJobOwnerEmail(""), false);
    assert.equal(isUsableJobOwnerEmail("   "), false);
    assert.equal(isUsableJobOwnerEmail("no-es-email"), false);
  });
});

describe("buildJobOwnerMailtoHref", () => {
  it("arma mailto con subject y sin body", () => {
    const href = buildJobOwnerMailtoHref("ana@example.com");
    assert.ok(href);
    assert.equal(href?.startsWith("mailto:"), true);
    assert.match(href ?? "", /ana%40example.com/);
    assert.match(href ?? "", new RegExp(`subject=${encodeURIComponent(JOB_CONTACT_EMAIL_SUBJECT)}`));
    assert.equal(href?.includes("body="), false);
  });

  it("devuelve null si el email no sirve", () => {
    assert.equal(buildJobOwnerMailtoHref(null), null);
    assert.equal(buildJobOwnerMailtoHref("invalido"), null);
  });
});
