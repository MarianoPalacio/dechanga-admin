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

---

## ADR-013 — Gate 2.2: infraestructura Firebase sin conexión real

**Fecha:** 2026-07-22  
**Estado:** Aceptada

**Contexto:** Preparar Session API (Gate 2.3) sin llamar a Firebase, sin claims ni usuarios, sobre el mismo proyecto de producción que la app móvil.

**Decisión:**

- Validación condicional: mock activo → Firebase opcional; mock off → Firebase cliente+servidor + `AUTH_ALLOWED_ORIGINS` obligatorios.
- Cookie Firebase tipada en `src/config/auth.ts`: `dechanga_admin_session` / `__Host-dechanga_admin_session`, TTL **8 horas**.
- Cookie mock separada (`dechanga_admin_mock_session`).
- Allowlist de orígenes + helpers `origins.ts` (sin Route Handlers aún).
- Admin SDK solo Node.js; App Check fuera de alcance.
- Logout normal no revoca refresh tokens; revocación fuerte solo incidentes/bajas.

**Impacto:** Base lista para Gate 2.3. Build y mock local siguen sin secretos. Fallo claro si se apaga el mock sin configurar env.

---

## ADR-014 — Gate 2.3: validar `auth_time` ≤ 5 minutos antes de Session Cookie

**Fecha:** 2026-07-22  
**Estado:** Aceptada (implementada)

**Contexto:** Un ID Token válido podría emitirse mucho después del login y convertirse en una sesión de 8 horas.

**Decisión:** Antes de `createSessionCookie`, comprobar `decodedToken.auth_time` y rechazar si la autenticación tiene más de **5 minutos**. Constante en `authSessionConfig.maxAuthAgeSeconds`.

**Impacto:** Reduce replay de tokens antiguos. Obliga a un login reciente para obtener sesión administrativa.

---

## ADR-015 — Gate 2.3: Session API con Firebase Session Cookies

**Fecha:** 2026-07-22  
**Estado:** Aceptada

**Contexto:** Intercambiar ID Token del cliente por cookie httpOnly verificable en servidor.

**Decisión:**

- `POST /api/auth/session` y `DELETE /api/auth/session` con `runtime = "nodejs"`.
- Validar Origin + Content-Type (POST) + body Zod `{ idToken }`.
- `verifyIdToken` → `admin === true` → `auth_time` ≤ 5 min → `createSessionCookie` (8 h).
- `getAdminSession` en modo real usa `verifySessionCookie` (sin checkRevoked continuo).
- Logout: solo borrar cookie; no `revokeRefreshTokens`.
- Respuestas 200/401/403/500 sin devolver tokens.

**Impacto:** Base lista para Login UI (Gate 2.4). Sin Firestore/Storage. Requiere claim admin y env Firebase para el camino real.

---

## ADR-016 — Gate 3.1: listado de verificaciones pendientes (solo lectura)

**Fecha:** 2026-07-24  
**Estado:** Aceptada

**Contexto:** El BackOffice debe listar solicitudes de identidad pendientes sin aprobar/rechazar ni tocar Storage. El enunciado de Gate 3.1 hablaba de colección top-level `identity_verifications` y `status == "pending"`.

**Decisión:**

1. Usar la estructura auditada del móvil: subcolección `users/{uid}/identity_verifications/{id}` vía **collection group**.
2. Filtrar `status == "pending_review"` (valores documentados: `pending_review` | `approved` | `rejected`).
3. Límite 50; orden descendente en memoria por la mejor fecha disponible (`submitted_at` → `created_at` → `privacy_accepted_at` → `terms_accepted_at` → `createTime` del documento).
4. Completar nombre/email con `users/{uid}` en batch (`getAll`).
5. Normalización defensiva: omitir docs inválidos; no exponer DNI ni paths.
6. Errores de índice/permiso/config se mapean a códigos internos; la UI muestra mensaje genérico.

**Impacto:** Lectura real con Admin SDK. Si en producción existiera un status literal `pending` o una colección top-level distinta, el listado quedaría vacío hasta alinear datos o el filtro. Aprobar/rechazar queda para un Gate posterior.

---

## ADR-017 — Gate 3.2: detalle de verificación con id opaco y Signed URLs

**Fecha:** 2026-07-24  
**Estado:** Aceptada

**Contexto:** El documento vive en `users/{uid}/identity_verifications/{id}`. Un `[id]` corto no alcanza: `collectionGroup` + `FieldPath.documentId()` exige path completo. Las referencias Storage auditadas son URLs `firebasestorage.googleapis.com` con `token` de larga duración.

**Decisión:**

1. URL pública `/verifications/[id]` donde `id` es `base64url(uid:verificationId)`, validado con charset seguro (sin `/` ni `..`).
2. Lectura directa por path construido solo tras decodificar/validar; si el `uid` del documento no coincide con el de la ruta → `not_found`.
3. Enriquecer con `users/{uid}` (`display_name` / `name` / `email`).
4. Parsear Storage refs → generar Signed URL Admin de lectura (TTL **5 minutos**). No persistir Signed URLs. No usar el token largo de FlutterFlow en la UI si la firma Admin funciona.
5. Mostrar DNI enmascarado; no loguear paths/tokens/DNI.
6. Permitir detalle de cualquier status conocido (o `unknown`) **sin acciones**.
7. Imágenes con `<img>` server-rendered (evitar `remotePatterns` amplios de `next/image`).

**Impacto:** Detalle revisable de forma segura. El dorso de DNI no está en el modelo actual. Aprobar/rechazar sigue fuera de alcance.