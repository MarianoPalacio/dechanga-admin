# Arquitectura — DeChanga Admin

## Contexto

DeChanga es una app móvil en producción (FlutterFlow) sobre Firebase Authentication, Cloud Firestore, Storage y Cloud Functions puntuales.

**DeChanga Admin** es un panel web Next.js independiente que, en el futuro, operará sobre el mismo proyecto Firebase sin modificar el código móvil ni inventar una API REST administrativa.

## Alcance actual

Incluye (hasta Gate 2.3):

- Base Next.js + TypeScript + Tailwind
- Env validado (público/privado) con reglas mock vs Firebase obligatorio
- Firebase Client/Admin (init diferida; Session API usa Admin Auth)
- `POST`/`DELETE /api/auth/session` (Session Cookie 8 h, Origin, `admin`, `auth_time`)
- Auth mock de desarrollo (cookie separada)
- `/login` y `/verifications` (placeholder; Login UI real pendiente)
- Health check mínimo
- Documentación

No incluye aún: Login UI definitivo, asignación de Custom Claims, lectura/escritura Firestore/Storage, reglas, Functions, aprobaciones, dashboard, pagos.

## Módulos

Definidos en `src/config/modules.ts`:

| Módulo        | Habilitado |
| ------------- | ---------- |
| verifications | sí         |
| users         | no         |
| jobs          | sí         |
| applications  | no         |
| reports       | no         |
| statistics    | no         |
| payments      | no         |

Solo se implementan pantallas del módulo habilitado.

## Separación cliente / servidor

| Capa            | Ubicación                           | Uso                                           |
| --------------- | ----------------------------------- | --------------------------------------------- |
| Client SDK      | `src/lib/firebase/client.ts`        | Auth de usuario, tokens (Gate 2.4 UI)         |
| Admin SDK       | `src/lib/firebase/admin.ts`         | Tokens/claims; **solo Node.js**, no Edge      |
| Env público     | `src/lib/env/client.ts`             | `NEXT_PUBLIC_*`                               |
| Env privado     | `src/lib/env/server.ts`             | Service Account, mock, `AUTH_ALLOWED_ORIGINS` |
| Orígenes        | `src/lib/auth/origins.ts`           | Allowlist CSRF (Origin en Session API)        |
| Auth config     | `src/config/auth.ts`                | Nombre cookie, TTL 8 h, política auth_time    |
| Firebase sesión | `src/lib/auth/firebase-session.ts`  | create/verify/clear Session Cookie            |
| Sesión          | `src/lib/auth/session.ts`           | Mock o Firebase según flag                    |
| Autorización    | `src/lib/auth/authorization.ts`     | Guardas servidor                              |
| Session API     | `src/app/api/auth/session/route.ts` | POST/DELETE, `runtime = "nodejs"`             |

## Cookies (separación de modos)

| Modo     | Cookie                                                                  | Estado                  |
| -------- | ----------------------------------------------------------------------- | ----------------------- |
| Mock     | `dechanga_admin_mock_session`                                           | Activa en dev con flag  |
| Firebase | `dechanga_admin_session` (dev) / `__Host-dechanga_admin_session` (prod) | Emitida por Session API |

TTL sesión administrativa real: **8 horas**.

## Estructura de carpetas (actual)

```text
src/
  app/
    (auth)/login/
    (admin)/verifications/
    (admin)/jobs/
    api/health/
    api/auth/session/
  components/layout/
  config/ (app, auth, modules)
  features/
    auth/components|services|schemas/
    verifications/{types,schemas,services,components,lib,actions}
    jobs/{types,schemas,services,components,actions}
  lib/
    auth/ (session, firebase-session, authorization, types, origins)
    env/
    errors/
    firebase/
docs/
```

## Runtime

Rutas futuras que usen `firebase-admin` deben declarar `export const runtime = "nodejs"`.  
No usar Edge Runtime con Admin SDK.

## Estructura futura documentada (aún no creada físicamente)

Cuando haga falta, se podrán agregar sin sobrearquitectura previa:

- `features/verifications/components/` — UI de detalle / acciones (Gate posterior)
- `src/types/` — tipos compartidos transversales
- `scripts/` — solo con scripts reales versionados

Ya existe (Gate 3.1–3.2): `features/verifications/{types,schemas,services,components,lib}` para listado y detalle de solo lectura.

## Estructura existente de Firestore (solo documentación)

Rutas de datos usadas por la app móvil (no inventadas por este panel):

```text
users/{uid}
users/{uid}/identity_verifications/{verificationId}
jobs/{jobId}
```

### Gate 3.1 — lectura administrativa (listado)

- **Consulta:** `collectionGroup("identity_verifications").where("status", "==", "pending_review").limit(50)`
- **Índice:** single-field `status` con scope **COLLECTION_GROUP** (exemption)
- **Orden:** en memoria por fecha de envío descendente
- **Enriquecimiento:** `firestore.getAll` sobre `users/{uid}` para nombre/email (batch)
- **UI listado:** sin DNI, paths, URLs sensibles, teléfono ni dirección
- **Estado pendiente real:** `pending_review` (no `pending`; ver ADR-016)

### Gate 3.2 — detalle (solo lectura)

- **URL:** `/verifications/[id]` con id opaco `base64url(uid:verificationId)` (ADR-017)
- **Lectura directa:** `users/{uid}/identity_verifications/{id}` + `users/{uid}`
- **Storage:** parsea `selfie_path` / `dni_photo_path` / `dni_back_path` (URLs Firebase download con token en origen) → Signed URL Admin TTL 5 min
- **Imágenes:** `<img>` controlado (no `next/image` / remotePatterns abiertos)
- **Privacidad:** DNI y UID enmascarados; `dynamic=force-dynamic`; `unstable_noStore`; robots noindex/noarchive
- **Estados:** permite ver `pending_review`, `approved` y `rejected` sin acciones de escritura
- **Dorso DNI:** no existe en documentos auditados; la UI muestra “no disponible”

### Gate 3.4 — historial y consulta

- **URL:** `/verifications?status=…&q=…&dateFrom=…&dateTo=…` (Zod / defaults seguros)
- **Consulta:** collectionGroup; `where status` salvo `all`; límite 50; sin orderBy remoto
- **Post-filtro local:** `q` (nombre/email/uid) y fechas sobre `displayAt`
- **UI:** pestañas + formulario GET + tabla con revisión/observación
- **Índice:** reutiliza COLLECTION_GROUP ASC sobre `status` (Gate 3.1); “all” no exige where

### Gate 3.5 — retención Storage

- **Criterio:** approved/rejected + `reviewed_at` ≤ now−3d + sin `documents_deleted_at`
- **Consulta:** por status (`approved` / `rejected`) + `reviewed_at <= cutoff` + `orderBy reviewed_at ASC` + paginación cursor; filtros `documents_deleted_at` / refs en memoria
- **Servicio:** `deleteExpiredVerificationDocuments` (idempotente; dry-run; `hasMore` si hay más páginas)
- **CLI:** `npm run retention:documents`
- **Cron opcional:** `POST /api/internal/retention/documents` + `RETENTION_CRON_SECRET`
- **UI:** sin Signed URLs si documentación eliminada
- **Índice:** COLLECTION_GROUP y COLLECTION `status` ASC + `reviewed_at` ASC (`firestore.indexes.json`; crear en Console antes de producción)

Campos actuales de verificación (auditados en producción):

- `uid`
- `dni_number`
- `dni_photo_path`
- `dni_back_path` (dorso; opcional en registros antiguos)
- `selfie_path`
- `status`
- `privacy_accepted`
- `privacy_accepted_at`
- `terms_accepted`
- `terms_accepted_at`
- `review_notes`

La app móvil usa principalmente `users/{uid}.verified` para saber si el usuario está verificado.

Roles comerciales en la app (no son roles del panel admin):

- `contratista`
- `prestador`

## Estados de verificación

Exactamente:

- `pending_review`
- `approved`
- `rejected`

## Política de conservación (post-decisión)

Al aprobar o rechazar (Gate 3.3 escribe auditoría; el borrado de archivos es futuro):

- `reviewed_at`
- `reviewed_by`
- `review_notes`
- (futuro) `delete_scheduled_for`
- `documents_deleted_at` (Gate 3.5; tras borrado Storage)

Se conserva `dni_number`.  
A los 3 días desde `reviewed_at` se eliminan de Storage los objetos de `dni_photo_path`, `dni_back_path` y `selfie_path`, y luego se limpian esos campos en Firestore.  
**Nunca** eliminar toda la carpeta `users/{uid}/`.

La app móvil ignorará los campos adicionales.

## Publicaciones (`jobs`)

- **Listado:** `/jobs` — `collection("jobs").orderBy("created_at", "desc")` + `startAfter` por snapshot del cursor. Página de 50. Dueños vía `users/{created_by}`.
- **Dependencia de fecha:** Firestore excluye del `orderBy("created_at")` los docs sin ese campo. Verificación en producción (2026-08-18): 25/25 jobs tienen `created_at` válido.
- **Detalle:** `/jobs/[id]` (document id). Título, descripción, categoría, fecha, presupuesto, ubicación resumida, foto https, status, is_deleted, nombre/email. Sin DNI ni identity_verifications.
- **Contacto:** `mailto:` con asunto fijo; sin body ni SMTP.
- **Eliminación:** transacción; `is_deleted=true`, `admin_deleted_at`, `admin_deleted_by`. No cambia `status`. Bloquea `finished` e `isTaken`. Idempotente si ya estaba eliminada.
- **Índice:** single-field `created_at` DESC. Sin compuestos nuevos.
- **Riesgo:** no hay código FlutterFlow para probar que todas las pantallas filtran `is_deleted`.

## Restricciones

- Sin conexión a producción en esta etapa
- Sin modificar reglas Firestore/Storage
- Sin Custom Claims todavía
- Auth admin futura por claim `admin=true`, no por `users.role`
- Sin confiar solo en ocultar rutas en el cliente

## Decisiones

Ver [DECISIONS.md](./DECISIONS.md).

## Riesgos conocidos

1. Conectar producción demasiado pronto con privilegios Admin.
2. Confundir roles comerciales con autorización del panel.
3. Exponer URLs firmadas o paths de documentos sensibles en logs/UI.
4. Inicializar Admin SDK desde código de cliente por error de import.
5. Dejar mock activo en un deploy con mala configuración de entorno.
