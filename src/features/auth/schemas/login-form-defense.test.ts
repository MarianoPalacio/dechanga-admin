/**
 * Tests de defensa del formulario de login (sin submit GET ni password en URL).
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  FIREBASE_LOGIN_NATIVE_FORM_ATTRIBUTES,
  LOGIN_JS_REQUIRED_MESSAGE,
  buildNativeGetSubmitSearchParams,
  canExposeCredentialsInUrl,
  hasNativeLoginPageAction,
  isDefensiveNativeLoginForm,
  isLoginSubmitClientReady,
  resolveLoginSubmitButtonType,
  shouldContinueLoginAfterPreventDefault,
  urlSearchExposesPassword,
} from "./login-form-defense";

describe("FIREBASE_LOGIN_NATIVE_FORM_ATTRIBUTES", () => {
  it("no usa method GET", () => {
    assert.notEqual(FIREBASE_LOGIN_NATIVE_FORM_ATTRIBUTES.method.toLowerCase(), "get");
    assert.equal(FIREBASE_LOGIN_NATIVE_FORM_ATTRIBUTES.method.toLowerCase(), "post");
    assert.equal(canExposeCredentialsInUrl(FIREBASE_LOGIN_NATIVE_FORM_ATTRIBUTES), false);
  });

  it("no tiene action hacia /login", () => {
    assert.equal(hasNativeLoginPageAction(FIREBASE_LOGIN_NATIVE_FORM_ATTRIBUTES), false);
    assert.notEqual(FIREBASE_LOGIN_NATIVE_FORM_ATTRIBUTES.action, "/login");
    assert.ok(isDefensiveNativeLoginForm(FIREBASE_LOGIN_NATIVE_FORM_ATTRIBUTES));
  });
});

describe("canExposeCredentialsInUrl (causa histórica)", () => {
  it("marca como inseguro el form sin method (default GET del navegador)", () => {
    assert.equal(canExposeCredentialsInUrl({}), true);
    assert.equal(canExposeCredentialsInUrl({ method: undefined }), true);
    assert.equal(canExposeCredentialsInUrl({ method: "GET" }), true);
  });

  it("acepta POST", () => {
    assert.equal(canExposeCredentialsInUrl({ method: "post" }), false);
  });
});

describe("hasNativeLoginPageAction", () => {
  it("trata action ausente o vacía como envío a la URL actual (/login)", () => {
    assert.equal(hasNativeLoginPageAction({}), true);
    assert.equal(hasNativeLoginPageAction({ action: "" }), true);
    assert.equal(hasNativeLoginPageAction({ action: "/login" }), true);
  });

  it("rechaza action no utilizable (#)", () => {
    assert.equal(hasNativeLoginPageAction({ action: "#" }), false);
  });
});

describe("password en query params", () => {
  it("detecta el leak histórico /login?email=...&password=...", () => {
    const search = buildNativeGetSubmitSearchParams({
      email: "admin@example.com",
      password: "secret-value",
    });
    assert.ok(urlSearchExposesPassword(search));
    assert.ok(urlSearchExposesPassword(`?${search}`));
  });

  it("no expone password con los atributos defensivos (no hay GET)", () => {
    assert.equal(canExposeCredentialsInUrl(FIREBASE_LOGIN_NATIVE_FORM_ATTRIBUTES), false);
    assert.equal(urlSearchExposesPassword(""), false);
    assert.equal(urlSearchExposesPassword("email=admin%40example.com"), false);
  });
});

describe("flujo con JavaScript (onSubmit)", () => {
  it("continúa solo tras preventDefault e hidratación", () => {
    assert.equal(
      shouldContinueLoginAfterPreventDefault({
        preventDefaultCalled: true,
        isClientReady: true,
      }),
      true,
    );
    assert.equal(
      shouldContinueLoginAfterPreventDefault({
        preventDefaultCalled: false,
        isClientReady: true,
      }),
      false,
    );
    assert.equal(
      shouldContinueLoginAfterPreventDefault({
        preventDefaultCalled: true,
        isClientReady: false,
      }),
      false,
    );
  });

  it("habilita type=submit solo cuando el cliente está listo", () => {
    assert.equal(resolveLoginSubmitButtonType(false), "button");
    assert.equal(resolveLoginSubmitButtonType(true), "submit");
    assert.equal(isLoginSubmitClientReady({ isClientReady: false, isPending: false }), false);
    assert.equal(isLoginSubmitClientReady({ isClientReady: true, isPending: false }), true);
    assert.equal(isLoginSubmitClientReady({ isClientReady: true, isPending: true }), false);
  });
});

describe("fallback sin JavaScript", () => {
  it("expone el mensaje claro requerido", () => {
    assert.equal(
      LOGIN_JS_REQUIRED_MESSAGE,
      "Necesitás JavaScript habilitado para iniciar sesión.",
    );
  });
});
