# Decisiones arquitectónicas — DeChanga Admin

Registro de decisiones importantes, justificación e impacto.
Formato: fecha, contexto, decisión, consecuencias.

---

## ADR-001 — Aplicación web independiente del móvil FlutterFlow

**Fecha:** 2026-07-22  
**Estado:** Aceptada

**Contexto:** DeChanga móvil corre en FlutterFlow con Firebase. Se necesita un panel administrativo sin alterar el código ni el flujo móvil.

**Decisión:** Construir DeChanga Admin como proyecto Next.js separado que compartirá el mismo proyecto Firebase en etapas futuras, sin backend REST propio.

**Impacto:** Sin acoplamiento al repo FlutterFlow. El panel debe respetar estructuras Firestore/Storage existentes. Riesgo de divergencia de reglas si se cambian datos sin coordinación.

---

## ADR-002 — Next.js App Router + TypeScript estricto + Tailwind

**Fecha:** 2026-07-22  
**Estado:** Aceptada

**Contexto:** Se requiere UI administrativa, rutas privadas, trabajo servidor/cliente y tipado seguro.

**Decisión:** Usar Next.js (App Router), React, TypeScript `strict`, Tailwind CSS y ESLint/Prettier. Package name: `dechanga-admin`.

**Impacto:** Server Components y Server Actions para guards de sesión. No Pages Router. Node mínimo según engines de Next.js (`>=20.9.0`); recomendado Node 22 LTS.

---

## ADR-003 — Separación Firebase Client vs Admin SDK

**Fecha:** 2026-07-22  
**Estado:** Aceptada

**Contexto:** Auth de usuario y operaciones admin requieren privilegios distintos.

**Decisión:**

- `src/lib/firebase/client.ts` — Client SDK, solo `NEXT_PUBLIC_*`.
- `src/lib/firebase/admin.ts` — Admin SDK, solo servidor, Service Account.
- Inicialización diferida; sin credenciales ficticias; build posible sin Firebase conectado.

**Impacto:** Evita filtrar private keys al navegador. Errores controlados si se invoca sin config. En producción, fallos de config no se ocultan.

---

## ADR-004 — Autenticación mock solo en desarrollo

**Fecha:** 2026-07-22  
**Estado:** Aceptada (temporal)

**Contexto:** Esta etapa no conecta Firebase Auth ni Custom Claims.

**Decisión:** `ADMIN_AUTH_MOCK_ENABLED` habilita sesión mock con cookie HTTP-only (`httpOnly`, `sameSite=lax`, `path=/`, `secure` en production, TTL limitado). El payload es Base64 **sin firma**. Bloqueo total si `NODE_ENV === "production"`. Abstracción en `session.ts` / `authorization.ts` reemplazable. No se implementa HMAC sobre la cookie mock.

**Impacto:** Permite UI y guards sin producción. La cookie es falsificable y **no** es autenticación segura: solo navegación/pruebas locales. Próxima etapa: Auth cliente → ID Token → Admin SDK → claim `admin=true` → sesión servidor (reemplazo del mock).

---

## ADR-005 — Autorización por Custom Claim `admin`, no por `users.role`

**Fecha:** 2026-07-22  
**Estado:** Aceptada (diseño futuro)

**Contexto:** `users.role` es del dominio comercial (`contratista` | `prestador`) y no identifica administradores del panel.

**Decisión:** Los admins se autorizarán con Custom Claim `admin=true`, validado siempre en servidor.

**Impacto:** Evita mezclar roles de negocio con privilegios operativos. Requiere proceso seguro de asignación de claims fuera de este panel en su primera versión.

---

## ADR-006 — Módulos feature-flag en configuración

**Fecha:** 2026-07-22  
**Estado:** Aceptada

**Contexto:** El producto crecerá (users, jobs, pagos, etc.) pero hoy solo verificaciones.

**Decisión:** `src/config/modules.ts` declara flags. Solo `verifications: true`. Sin páginas ni navegación a módulos deshabilitados.

**Impacto:** Crecimiento controlado sin sobrearquitectura ni rutas muertas.

---

## ADR-007 — Política de conservación de evidencias (documentada, no implementada)

**Fecha:** 2026-07-22  
**Estado:** Aceptada (pendiente de implementación)

**Contexto:** DNI y selfies son sensibles; tras review deben borrarse de Storage.

**Decisión (futura):** Al aprobar/rechazar: `reviewed_at`, `reviewed_by`, `delete_scheduled_for`, `documents_deleted_at`. Conservar `dni_number`. Eliminar solo objetos de `dni_photo_path` y `selfie_path` a las 72h. Nunca borrar carpeta completa `users/{uid}/`.

**Impacto:** Cumplimiento y menor superficie de datos sensibles. Requiere job/scheduler futuro sin romper la app móvil (ignora campos nuevos).

---

## ADR-008 — Git local sin remoto en la fundación

**Fecha:** 2026-07-22  
**Estado:** Aceptada

**Contexto:** Evitar publicación accidental y commits no solicitados.

**Decisión:** Trabajar en `feature/admin-foundation`. Sin remote, sin push, sin commit automático. Repo GitHub manual (`dechanga-admin`) cuando el equipo lo autorice. Flujo: `feature/*` → `desarrollos` → `main`.

**Impacto:** Control humano del historial y de la publicación.

---

## ADR-009 — Validación de entorno con Zod (público vs privado)

**Fecha:** 2026-07-22  
**Estado:** Aceptada

**Contexto:** Mezclar env cliente/servidor es un riesgo de seguridad recurrente.

**Decisión:** `src/lib/env/client.ts` y `src/lib/env/server.ts` con esquemas separados. Private key normaliza `\\n` → saltos reales.

**Impacto:** Fallos tempranos y claros. El cliente no puede importar secretos si se respeta la frontera de módulos.

---

## ADR-010 — Sin middleware definitivo de Firebase Auth en esta etapa

**Fecha:** 2026-07-22  
**Estado:** Aceptada (temporal)

**Contexto:** Un middleware “completo” prematuro acoplaría mal el diseño de sesión real.

**Decisión:** Guardas en layout/servidor vía abstracción simple. Middleware Firebase Auth se diseñará con el flujo real de tokens.

**Impacto:** Menos deuda. La protección actual es suficiente para mock; no sustituye validación de ID Token.

---

## ADR-012 — Tipos de sesión en `lib/auth` y guarda única en layout

**Fecha:** 2026-07-22  
**Estado:** Aceptada

**Contexto:** `lib/auth` importaba `AdminSession` desde `features`, invirtiendo la dependencia. Además `requireAdminSession` corría en layout y en la page.

**Decisión:** Tipos en `src/lib/auth/types.ts`. Única guarda con `requireAdminSession` en `(admin)/layout.tsx`. La page/placeholder solo leen sesión para UI vía `getAdminSession`.

**Impacto:** Capas coherentes (`features` → `lib`) y un solo punto de autorización del área privada.

---

## ADR-011 — Rutas de sesión con `force-dynamic`

**Fecha:** 2026-07-22  
**Estado:** Aceptada

**Contexto:** El build marcó `/login` y `/verifications` como estáticas; eso rompería la cookie de sesión mock (y la futura sesión real).

**Decisión:** Declarar `export const dynamic = "force-dynamic"` en la home, login y layout admin.

**Impacto:** Las páginas dependientes de cookies/sesión se evalúan por request. Ligero costo de no cachear HTML estático en esas rutas, aceptable para un panel admin.
