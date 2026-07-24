/**
 * Pruebas del identificador opaco de ruta de verificaciones.
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  decodeVerificationRouteId,
  encodeVerificationRouteId,
  isSafeFirestoreSegment,
} from "./verification-route-id";

describe("verification-route-id", () => {
  it("codifica y decodifica uid + verificationId", () => {
    const encoded = encodeVerificationRouteId("userAbc123_uid", "verifId4567890abcd");
    assert.ok(encoded);
    assert.deepEqual(decodeVerificationRouteId(encoded!), {
      userId: "userAbc123_uid",
      verificationId: "verifId4567890abcd",
    });
  });

  it("rechaza segmentos con path traversal", () => {
    assert.equal(isSafeFirestoreSegment("../users"), false);
    assert.equal(isSafeFirestoreSegment("users/foo"), false);
    assert.equal(encodeVerificationRouteId("a/b", "id"), null);
    assert.equal(decodeVerificationRouteId("%%%"), null);
    assert.equal(decodeVerificationRouteId(""), null);
  });

  it("rechaza payload decodificado con separador inválido", () => {
    const invalid = Buffer.from("solo-uid", "utf8").toString("base64url");
    assert.equal(decodeVerificationRouteId(invalid), null);
  });
});
