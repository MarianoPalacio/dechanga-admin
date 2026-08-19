/**
 * Tests de eliminación administrativa de jobs (reglas e idempotencia).
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { AppError } from "@/lib/errors/app-error";
import { AdminSession } from "@/lib/auth/types";
import {
  ADMINISTRATIVE_JOB_DELETE_FIELD_NAMES,
  authorizeJobDeleteSession,
  buildAdministrativeDeleteFieldValues,
  deleteJobInputSchema,
  evaluateAdministrativeJobDeletion,
  resolveAdminActorFromSession,
} from "./delete-job";

const validJobId = "jobabcdefghijklmnopqr";

/**
 * Sesión admin de prueba.
 */
function adminSession(overrides: Partial<AdminSession> = {}): AdminSession {
  return {
    mode: "firebase",
    email: "admin@example.com",
    displayName: "Admin",
    uid: "adminUid123456789012345678901",
    isAdmin: true,
    ...overrides,
  };
}

describe("deleteJobInputSchema", () => {
  it("acepta jobId válido y rechaza extra", () => {
    const parsed = deleteJobInputSchema.safeParse({ jobId: validJobId });
    assert.equal(parsed.success, true);
    const extra = deleteJobInputSchema.safeParse({ jobId: validJobId, is_deleted: true });
    assert.equal(extra.success, false);
  });
});

describe("authorizeJobDeleteSession", () => {
  it("exige sesión admin", () => {
    assert.equal(authorizeJobDeleteSession(null), "PERMISSION_DENIED");
    assert.equal(authorizeJobDeleteSession(adminSession({ isAdmin: false })), "PERMISSION_DENIED");
    assert.equal(authorizeJobDeleteSession(adminSession()), "ok");
  });
});

describe("evaluateAdministrativeJobDeletion", () => {
  it("permite pending visible", () => {
    assert.deepEqual(
      evaluateAdministrativeJobDeletion({ status: "pending", is_deleted: false, isTaken: false }),
      { outcome: "apply" },
    );
  });

  it("es idempotente si ya está eliminada", () => {
    assert.deepEqual(
      evaluateAdministrativeJobDeletion({ status: "pending", is_deleted: true, isTaken: false }),
      { outcome: "already_deleted" },
    );
  });

  it("bloquea finished", () => {
    assert.deepEqual(
      evaluateAdministrativeJobDeletion({ status: "finished", is_deleted: false, isTaken: true }),
      { outcome: "forbidden", code: "JOB_FINISHED" },
    );
  });

  it("bloquea isTaken para no romper un trabajo en curso", () => {
    assert.deepEqual(
      evaluateAdministrativeJobDeletion({ status: "pending", is_deleted: false, isTaken: true }),
      { outcome: "forbidden", code: "JOB_TAKEN" },
    );
  });
});

describe("buildAdministrativeDeleteFieldValues", () => {
  it("escribe is_deleted y admin_deleted_by; el at lo pone serverTimestamp", () => {
    const fields = buildAdministrativeDeleteFieldValues("admin-uid");
    assert.equal(fields.is_deleted, true);
    assert.equal(fields.admin_deleted_by, "admin-uid");
    assert.equal(ADMINISTRATIVE_JOB_DELETE_FIELD_NAMES.isDeleted, "is_deleted");
    assert.equal(ADMINISTRATIVE_JOB_DELETE_FIELD_NAMES.deletedAt, "admin_deleted_at");
    assert.equal(ADMINISTRATIVE_JOB_DELETE_FIELD_NAMES.deletedBy, "admin_deleted_by");
    assert.equal("admin_deleted_at" in fields, false);
  });
});

describe("doble acción / idempotencia", () => {
  it("la segunda evaluación no vuelve a apply", () => {
    const first = evaluateAdministrativeJobDeletion({
      status: "pending",
      is_deleted: false,
      isTaken: false,
    });
    assert.equal(first.outcome, "apply");
    const second = evaluateAdministrativeJobDeletion({
      status: "pending",
      is_deleted: true,
      isTaken: false,
    });
    assert.equal(second.outcome, "already_deleted");
  });
});

describe("resolveAdminActorFromSession", () => {
  it("usa uid firebase", () => {
    assert.equal(resolveAdminActorFromSession(adminSession()), "adminUid123456789012345678901");
  });

  it("usa mock:email si no hay uid", () => {
    assert.equal(
      resolveAdminActorFromSession(adminSession({ mode: "mock", uid: null, email: "dev@example.com" })),
      "mock:dev@example.com",
    );
  });

  it("falla sin identidad", () => {
    assert.throws(
      () => resolveAdminActorFromSession(adminSession({ uid: null, email: "" })),
      (error: unknown) => error instanceof AppError && error.code === "PERMISSION_DENIED",
    );
  });
});
