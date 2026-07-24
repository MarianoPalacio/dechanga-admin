/**
 * Pruebas del schema y helpers de decisión de verificaciones.
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { encodeVerificationRouteId } from "../lib/verification-route-id";
import {
  assertVerificationUidMatches,
  canDecideVerificationStatus,
  mapDecisionToUserVerified,
  mapDecisionToVerificationStatus,
  resolveReviewedByFromSession,
  sanitizeReviewNotes,
  verificationDecisionInputSchema,
} from "./verification-decision";
import { AppError } from "@/lib/errors/app-error";

const validRouteId = encodeVerificationRouteId(
  "userUid123456789012345678",
  "verifId1234567890ab",
)!;

describe("sanitizeReviewNotes", () => {
  it("hace trim y elimina HTML simple", () => {
    assert.equal(sanitizeReviewNotes("  hola   mundo  "), "hola mundo");
    assert.equal(sanitizeReviewNotes("<b>motivo</b>"), "motivo");
  });
});

describe("verificationDecisionInputSchema", () => {
  it("acepta approve sin notas", () => {
    const parsed = verificationDecisionInputSchema.safeParse({
      routeId: validRouteId,
      decision: "approve",
      notes: "   ",
    });
    assert.equal(parsed.success, true);
    if (parsed.success) {
      assert.equal(parsed.data.notes, "");
      assert.equal(parsed.data.decision, "approve");
    }
  });

  it("acepta approve con notas", () => {
    const parsed = verificationDecisionInputSchema.safeParse({
      routeId: validRouteId,
      decision: "approve",
      notes: " Documentación ok ",
    });
    assert.equal(parsed.success, true);
    if (parsed.success) {
      assert.equal(parsed.data.notes, "Documentación ok");
    }
  });

  it("rechaza reject sin motivo", () => {
    const parsed = verificationDecisionInputSchema.safeParse({
      routeId: validRouteId,
      decision: "reject",
      notes: "  ",
    });
    assert.equal(parsed.success, false);
  });

  it("rechaza reject con motivo corto", () => {
    const parsed = verificationDecisionInputSchema.safeParse({
      routeId: validRouteId,
      decision: "reject",
      notes: "no",
    });
    assert.equal(parsed.success, false);
  });

  it("acepta reject válido", () => {
    const parsed = verificationDecisionInputSchema.safeParse({
      routeId: validRouteId,
      decision: "reject",
      notes: "Selfie ilegible",
    });
    assert.equal(parsed.success, true);
  });

  it("rechaza decision inválida", () => {
    const parsed = verificationDecisionInputSchema.safeParse({
      routeId: validRouteId,
      decision: "maybe",
      notes: "",
    });
    assert.equal(parsed.success, false);
  });

  it("rechaza routeId inválido", () => {
    const parsed = verificationDecisionInputSchema.safeParse({
      routeId: "%%%",
      decision: "approve",
      notes: "",
    });
    assert.equal(parsed.success, false);
  });

  it("rechaza campos extra (strict)", () => {
    const parsed = verificationDecisionInputSchema.safeParse({
      routeId: validRouteId,
      decision: "approve",
      notes: "",
      reviewed_by: "attacker",
      status: "approved",
    });
    assert.equal(parsed.success, false);
  });
});

describe("decision mapping", () => {
  it("mapea approve → approved / verified true", () => {
    assert.equal(mapDecisionToVerificationStatus("approve"), "approved");
    assert.equal(mapDecisionToUserVerified("approve"), true);
  });

  it("mapea reject → rejected / verified false", () => {
    assert.equal(mapDecisionToVerificationStatus("reject"), "rejected");
    assert.equal(mapDecisionToUserVerified("reject"), false);
  });
});

describe("canDecideVerificationStatus", () => {
  it("solo permite pending_review", () => {
    assert.equal(canDecideVerificationStatus("pending_review"), true);
    assert.equal(canDecideVerificationStatus("approved"), false);
    assert.equal(canDecideVerificationStatus("rejected"), false);
    assert.equal(canDecideVerificationStatus("pending"), false);
  });
});

describe("assertVerificationUidMatches", () => {
  it("acepta uid coincidente o ausente", () => {
    assert.equal(assertVerificationUidMatches("abc", "abc").ok, true);
    assert.equal(assertVerificationUidMatches(undefined, "abc").ok, true);
  });

  it("detecta mismatch", () => {
    const result = assertVerificationUidMatches("other", "abc");
    assert.equal(result.ok, false);
    if (!result.ok) {
      assert.equal(result.code, "VERIFICATION_UID_MISMATCH");
    }
  });
});

describe("resolveReviewedByFromSession", () => {
  it("prefiere uid de Firebase", () => {
    assert.equal(
      resolveReviewedByFromSession({
        mode: "firebase",
        email: "admin@example.com",
        displayName: "Admin",
        uid: "adminUid123",
        isAdmin: true,
      }),
      "adminUid123",
    );
  });

  it("usa prefijo mock cuando no hay uid", () => {
    assert.equal(
      resolveReviewedByFromSession({
        mode: "mock",
        email: "dev@example.com",
        displayName: "Dev",
        uid: null,
        isAdmin: true,
      }),
      "mock:dev@example.com",
    );
  });

  it("falla sin uid en modo firebase", () => {
    assert.throws(
      () =>
        resolveReviewedByFromSession({
          mode: "firebase",
          email: "admin@example.com",
          displayName: "Admin",
          uid: null,
          isAdmin: true,
        }),
      (error: unknown) => error instanceof AppError && error.code === "PERMISSION_DENIED",
    );
  });
});
