/**
 * Pruebas de helpers de UI del flujo de decisión.
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  canSubmitDecisionDialog,
  countDecisionNotesCharacters,
  mapDecisionActionErrorForUi,
  validateDecisionNotesForUi,
} from "./verification-decision-ui";

describe("validateDecisionNotesForUi", () => {
  it("permite aprobar con notas vacías", () => {
    assert.equal(validateDecisionNotesForUi("approve", "   "), null);
  });

  it("exige motivo en rechazo", () => {
    assert.ok(validateDecisionNotesForUi("reject", ""));
    assert.ok(validateDecisionNotesForUi("reject", "no"));
    assert.equal(validateDecisionNotesForUi("reject", "Motivo válido"), null);
  });
});

describe("canSubmitDecisionDialog", () => {
  it("requiere checkbox marcado", () => {
    assert.equal(
      canSubmitDecisionDialog({
        confirmed: false,
        decision: "approve",
        notes: "",
        isPending: false,
      }),
      false,
    );
    assert.equal(
      canSubmitDecisionDialog({
        confirmed: true,
        decision: "approve",
        notes: "",
        isPending: false,
      }),
      true,
    );
  });

  it("bloquea durante pending", () => {
    assert.equal(
      canSubmitDecisionDialog({
        confirmed: true,
        decision: "approve",
        notes: "",
        isPending: true,
      }),
      false,
    );
  });

  it("bloquea rechazo sin motivo válido", () => {
    assert.equal(
      canSubmitDecisionDialog({
        confirmed: true,
        decision: "reject",
        notes: "ab",
        isPending: false,
      }),
      false,
    );
  });
});

describe("mapDecisionActionErrorForUi", () => {
  it("especializa ya revisada", () => {
    assert.match(
      mapDecisionActionErrorForUi("VERIFICATION_ALREADY_REVIEWED", "x"),
      /ya fue revisada/i,
    );
  });

  it("usa fallback genérico", () => {
    assert.equal(
      mapDecisionActionErrorForUi("UNKNOWN", "No se pudo completar la acción. Intentá nuevamente."),
      "No se pudo completar la acción. Intentá nuevamente.",
    );
  });
});

describe("countDecisionNotesCharacters", () => {
  it("cuenta el valor visible", () => {
    assert.equal(countDecisionNotesCharacters("abc"), 3);
  });
});
