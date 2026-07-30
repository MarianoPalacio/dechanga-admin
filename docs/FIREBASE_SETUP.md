# Firebase setup — DeChanga Admin

Guía de configuración. **Gate 2.2 no ejecuta conexión real** a Firebase (sin login, sin Admin calls, sin Firestore/Storage).

## Variables públicas (Client SDK)

| Variable                                   | Uso        |
| ------------------------------------------ | ---------- |
| `NEXT_PUBLIC_FIREBASE_API_KEY`             | Config web |
| `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`         | Auth       |
| `NEXT_PUBLIC_FIREBASE_PROJECT_ID`          | Proyecto   |
| `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET`      | Storage    |
| `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID` | Messaging  |
| `NEXT_PUBLIC_FIREBASE_APP_ID`              | App web    |

Solo estas pueden llegar al navegador.

## Variables privadas (Admin SDK)

| Variable                | Uso                                       |
| ----------------------- | ----------------------------------------- |
| `FIREBASE_PROJECT_ID`   | Proyecto                                  |
| `FIREBASE_CLIENT_EMAIL` | Email de la Service Account               |
| `FIREBASE_PRIVATE_KEY`  | Clave privada (con `\n` escapados en env) |

Solo servidor Node.js. Nunca `NEXT_PUBLIC_`.

Al inicializar, el código reemplaza `\\n` por saltos de línea reales.

## Orígenes (CSRF / Session API)

| Variable               | Uso                                                    |
| ---------------------- | ------------------------------------------------------ |
| `AUTH_ALLOWED_ORIGINS` | Lista separada por comas (ej. `http://localhost:3000`) |

Obligatoria cuando el mock está apagado. Helpers: `src/lib/auth/origins.ts`.

## Reglas de obligatoriedad

| Condición                   | Firebase cliente/servidor | `AUTH_ALLOWED_ORIGINS` |
| --------------------------- | ------------------------- | ---------------------- |
| Mock `true` y no production | Opcional                  | Opcional               |
| Mock `false`                | **Obligatorio**           | **Obligatorio**        |
| `NODE_ENV=production`       | Mock **bloqueado**        | Según modo real        |

## Service Account

1. Crear (cuando se autorice) una Service Account con el mínimo privilegio necesario.
2. Descargar el JSON **fuera del repo**.
3. Mapear `project_id`, `client_email`, `private_key` a las variables privadas.
4. Rotar si se filtra. No commitear el JSON.

## Session Cookie (configurada en código)

Definida en `src/config/auth.ts` (no vía env):

| Entorno          | Nombre                          |
| ---------------- | ------------------------------- |
| Desarrollo       | `dechanga_admin_session`        |
| Producción HTTPS | `__Host-dechanga_admin_session` |

- TTL: **8 horas**
- Emisión/verificación: Gate 2.3 (`createSessionCookie` / `verifySessionCookie`)
- Antes de emitir: `auth_time` del ID Token ≤ **5 minutos**

## Firebase Authentication (flujo Gate 2.3+)

1. Login cliente: `signInWithEmailAndPassword`
2. Obtener ID Token (sin `localStorage`)
3. `POST /api/auth/session` con validación de Origin
4. `verifyIdToken` + `auth_time` + claim `admin === true`
5. `createSessionCookie` → cookie httpOnly
6. Rutas admin: `verifySessionCookie` en Node.js (`runtime = "nodejs"`)

## Custom Claim `admin=true`

- Fuente de verdad de autorización del panel administrativo.
- **No** se configura en Firestore (`users.role` es solo `contratista` | `prestador`).
- **No** se asigna desde la consola de usuarios de Firebase (no hay toggle de claims ahí).
- Es un **custom claim** de Firebase Authentication, gestionado con Admin SDK (`setCustomUserClaims`).

### Asignar el claim (herramienta local)

Requisitos:

- Usuario **ya existente** en Firebase Authentication (mismo proyecto).
- Variables `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY` en `.env.local` (o el entorno).
- Si `ADMIN_AUTH_MOCK_ENABLED=false`, también aplican el resto de variables obligatorias de Gate 2.2.

Comando (no hardcodear emails en el repo):

```bash
npm run admin:set-claim -- "correo@dominio.com"
```

El script:

1. Muestra el correo (enmascarado) y pide escribir exactamente `CONFIRMAR`.
2. Busca el usuario por email (`getUserByEmail`).
3. Preserva los custom claims existentes y agrega/actualiza `admin: true`.
4. Confirma en pantalla solo email/UID enmascarados y `admin: true`.

Después de cambiar claims, el usuario **debe volver a autenticarse** o renovar el ID Token (`getIdToken(true)`). Un token emitido antes del cambio **no** incluye el claim nuevo; la Session API lo rechazará con 403 hasta renovar.

### Retirar el claim (futuro)

Aún no hay script de remoción en este repo. El procedimiento futuro sería volver a `setCustomUserClaims` preservando el resto de claims y omitiendo `admin`, o fijando `admin: false`, y luego forzar re-login / refresh del token. No ejecutar cambios ad hoc sin proceso aprobado.

## Runtime

Firebase Admin **solo Node.js**. No Edge.

## Revocación

- Logout normal: clear cookie (+ signOut cliente). Sin `revokeRefreshTokens` por defecto.
- Revocación fuerte: incidentes / bajas.

## App Check

Fuera de alcance de Gate 2.

## Modo mock

`ADMIN_AUTH_MOCK_ENABLED=true` permite UI sin Firebase.  
Bloqueado si `NODE_ENV === "production"`.  
Cookie mock distinta: `dechanga_admin_mock_session`.

## Login UI real (flujo del navegador)

Con `ADMIN_AUTH_MOCK_ENABLED=false` y variables Firebase configuradas:

```text
/login
  → signInWithEmailAndPassword (Client SDK)
  → user.getIdToken(true)
  → POST /api/auth/session { idToken }
  → Session Cookie httpOnly
  → /verifications
```

Logout:

```text
DELETE /api/auth/session → signOut(Client SDK) → /login
```

Protección de `/verifications`: layout `(admin)` llama `requireAdminSession()` → `getAdminSession()` → `verifySessionCookie` + claim `admin`. No alcanza con estar logueado solo en el Client SDK.

### Prueba manual del flujo completo

```bash
npm run dev
```

1. Abrir `http://localhost:3000/login`.
2. Ingresar con el usuario administrador (claim `admin=true`).
3. En DevTools → Network: `POST /api/auth/session` debe ser **200**.
4. Debe redirigir a `/verifications` y mostrar el listado (o “No hay verificaciones pendientes.”).
5. Recargar `/verifications`: la sesión debe persistir (cookie).
6. Cerrar sesión → `/login`.
7. Abrir `/verifications` sin cookie → redirect a `/login`.

Casos negativos (mensaje genérico en UI, sin detalles internos):

- Contraseña incorrecta.
- Usuario sin `admin=true` (session API 403 → signOut + error genérico).
- Acceso directo a `/verifications` sin cookie.

## Lectura de verificaciones (Gate 3.1)

Solo Firebase Admin en servidor. Sin Client SDK Firestore. Sin Storage.

| Aspecto | Detalle |
| ------- | ------- |
| Path real | `users/{uid}/identity_verifications/{id}` |
| API | `collectionGroup("identity_verifications")` |
| Filtro | `status == "pending_review"` |
| Límite | 50 |
| Orden | en memoria (no `orderBy` remoto en este Gate) |
| Users | `getAll` batch sobre UIDs únicos |
| Código | `src/features/verifications/services/list-pending-verifications.ts` |

### Índices

La consulta actual (solo `where` + `limit`, sin `orderBy`) normalmente no exige índice compuesto.

Si en el futuro se agrega `orderBy("submitted_at")` o similar, Firestore devolverá `FAILED_PRECONDITION` con un enlace de creación de índice en el mensaje de error del servidor. **No** crear índices desde código. La UI no muestra ese enlace; solo un mensaje genérico.

Códigos internos de log (sin PII):

- `FIREBASE_ADMIN_NOT_CONFIGURED`
- `FIRESTORE_INDEX_REQUIRED`
- `FIRESTORE_PERMISSION_DENIED`
- `FIRESTORE_READ_FAILED`

### Documento de prueba (Console)

Crear bajo un UID de prueba (sin DNI real ni imágenes):

```text
users/test-user-id/identity_verifications/{auto-id}
```

Campos mínimos:

- `uid`: `"test-user-id"`
- `status`: `"pending_review"`
- `privacy_accepted_at` / `terms_accepted_at`: Timestamp actual (opcional pero útil para fecha)

En `users/test-user-id` (opcional): `email`, `display_name` / `name`.

## Detalle de verificación (Gate 3.2)

| Aspecto | Detalle |
| ------- | ------- |
| Ruta | `/verifications/[id]` |
| Id de ruta | opaco `base64url(uid:verificationId)` |
| Lectura | `users/{uid}/identity_verifications/{id}` + `users/{uid}` |
| Storage | Signed URL read, TTL 5 minutos |
| Código | `get-verification-detail.ts`, `create-verification-document-view.ts` |
| Cache | `force-dynamic` + `unstable_noStore` |
| Robots | noindex / noarchive |

Referencias Storage auditadas: strings `https://firebasestorage.googleapis.com/...` con query `token=` (o path relativo / `gs://`) en:

- `selfie_path`
- `dni_photo_path` (frente)
- `dni_back_path` (dorso; canónico; ausente en verificaciones anteriores)

El panel las parsea y re-firma; no las reexpone tal cual. Si `documents_deleted_at` existe, no genera Signed URLs.

Aliases tolerados (legacy): `user_id`, `dni`, `dni_front_path`, `dni_dorso_path`, `dni_photo_back_path`, `first_name`/`last_name`, `date_of_birth`/`birth_date`.

## Aprobar / rechazar (Gate 3.3)

| Aspecto | Detalle |
| ------- | ------- |
| Mecanismo | Server Action `decideVerificationAction` |
| Transacción | `status`, `reviewed_at`, `reviewed_by`, `review_notes` + `users.verified` |
| Aprobar | `approved` + `verified=true` |
| Rechazar | `rejected` + `verified=false` (motivo obligatorio) |
| Concurrencia | segunda decisión → `VERIFICATION_ALREADY_REVIEWED` |
| Fuera de alcance (3.3) | reversión de decisión; borrado Storage → Gate 3.5 |

## Historial (Gate 3.4)

| Aspecto | Detalle |
| ------- | ------- |
| Ruta | `/verifications` + query params |
| Default | `status=pending_review` |
| Consulta | collectionGroup ± `where status`; limit 50; orden en memoria |
| Búsqueda/fechas | locales sobre el lote (no full-text) |
| Índice | COLLECTION_GROUP `status` ASC (ya requerido en 3.1) |

## Retención de documentación (Gate 3.5)

| Aspecto | Detalle |
| ------- | ------- |
| Antigüedad | 3 días desde `reviewed_at` (UTC) |
| Campos Storage | `selfie_path`, `dni_photo_path`, `dni_back_path` (prefijo `users/`) |
| Consulta | Por cada status `approved`/`rejected`: `reviewed_at <= cutoff`, `orderBy reviewed_at ASC`, páginas con cursor |
| Filtro local | Sin `documents_deleted_at`; con refs sensibles |
| Tope por run | `maxDocumentsPerRun` (default 1000); si `hasMore`, repetir job |
| Índices | Ver sección siguiente (obligatorios antes de producción) |
| CLI dry-run | `npm run retention:documents -- --dry-run` |
| CLI real | `npm run retention:documents -- --execute` |
| Cron | `POST /api/internal/retention/documents` + `RETENTION_CRON_SECRET` |
| Post-borrado | `documents_deleted_at` + delete de campos de ruta |

La eliminación de objetos en Storage es **irreversible**.

### Índices Firestore obligatorios (retención)

La retención **falla** con `FAILED_PRECONDITION` / “The query requires an index” si estos índices no existen o no están en estado **Enabled**.

Definición versionada en el repo: [`firestore.indexes.json`](../firestore.indexes.json).

| Scope | Collection group | Campos |
| ----- | ---------------- | ------ |
| **COLLECTION_GROUP** | `identity_verifications` | `status` ASC, `reviewed_at` ASC |
| **COLLECTION** | `identity_verifications` | `status` ASC, `reviewed_at` ASC |

- **COLLECTION_GROUP:** corrida normal (`collectionGroup`).
- **COLLECTION:** corridas con `--only-uid` (subcolección `users/{uid}/identity_verifications`).

#### Crear desde Firebase Console (sin Firebase CLI)

1. Abrir [Firebase Console](https://console.firebase.google.com) → proyecto DeChanga → **Build** → **Firestore Database**.
2. Pestaña **Indexes** → **Composite**.
3. **Create index** (repetir para ambos scopes):

**Índice A — collection group (producción / cron)**

- Collection ID: `identity_verifications`
- Query scope: **Collection group**
- Fields:
  - `status` → Ascending
  - `reviewed_at` → Ascending
- Create → esperar estado **Enabled**

**Índice B — collection (fixture / `--only-uid`)**

- Collection ID: `identity_verifications`
- Query scope: **Collection**
- Fields:
  - `status` → Ascending
  - `reviewed_at` → Ascending
- Create → esperar estado **Enabled**

4. Alternativa rápida: ejecutar un dry-run de retención; si falta el índice, el error de Admin SDK incluye una URL para crearlo con un clic. Preferir crearlos **antes** del go-live.

#### Desplegar con Firebase CLI (opcional)

Si más adelante se agrega `firebase.json` al repo:

```bash
firebase deploy --only firestore:indexes
```

Hasta entonces, la fuente de verdad del índice es `firestore.indexes.json` + alta manual en Console.

#### Verificación pre-producción

```bash
npm run retention:documents -- --dry-run --limit=10
```

Debe completar sin `FAILED_PRECONDITION` / “requires an index”. Si falla, no desplegar el cron hasta que ambos índices estén **Enabled**.

## Session API (Gate 2.3)

| Método   | Ruta                | Efecto                                  |
| -------- | ------------------- | --------------------------------------- |
| `POST`   | `/api/auth/session` | Crea Session Cookie desde `{ idToken }` |
| `DELETE` | `/api/auth/session` | Borra Session Cookie (logout)           |

Requisitos: `runtime = "nodejs"`, Origin en `AUTH_ALLOWED_ORIGINS`, Firebase Admin configurado, claim `admin=true`, `auth_time` ≤ 5 minutos.

Helpers: `createSession` / `verifySession` / `clearSession` en `src/lib/auth/firebase-session.ts`.

### Pruebas manuales (sin loguear tokens)

Preparación:

```bash
# .env.local con Firebase real + mock apagado, por ejemplo:
ADMIN_AUTH_MOCK_ENABLED=false
AUTH_ALLOWED_ORIGINS=http://localhost:3000
# + NEXT_PUBLIC_FIREBASE_* y FIREBASE_*
npm run dev
```

Obtener un ID Token solo en herramientas locales (Auth client / script propio). **No** pegar tokens en chats ni commits.

| Caso                  | Cómo                                            | Esperado                                     |
| --------------------- | ----------------------------------------------- | -------------------------------------------- |
| Origin ausente        | `POST` sin header `Origin`                      | **403**                                      |
| Origin no permitido   | `Origin: http://evil.example`                   | **403**                                      |
| Content-Type inválido | `POST` sin `application/json`                   | **401**                                      |
| Body inválido         | `{}` o sin `idToken`                            | **401**                                      |
| Token inválido        | `idToken` inventado                             | **401**                                      |
| Token vencido         | ID Token expirado                               | **401**                                      |
| Sin claim admin       | Usuario Auth válido sin `admin=true`            | **403**                                      |
| `auth_time` > 5 min   | Token válido pero login antiguo                 | **401**                                      |
| Cookie inexistente    | Visitar `/verifications` sin cookie (mock off)  | redirect `/login`                            |
| Cookie válida         | Tras `POST` exitoso, abrir `/verifications`     | **200** área privada                         |
| Logout                | `DELETE /api/auth/session` con Origin permitido | **200**; luego área privada redirige a login |

Ejemplos (reemplazar `ID_TOKEN` localmente):

```bash
# 403 — origen inválido
curl -s -o /dev/null -w "%{http_code}\n" \
  -X POST http://localhost:3000/api/auth/session \
  -H "Origin: http://evil.example" \
  -H "Content-Type: application/json" \
  -d '{"idToken":"x"}'

# 401 — token inválido (con origen permitido)
curl -s -o /dev/null -w "%{http_code}\n" \
  -X POST http://localhost:3000/api/auth/session \
  -H "Origin: http://localhost:3000" \
  -H "Content-Type: application/json" \
  -d '{"idToken":"token-invalido"}'

# 200 — logout (borra cookie; no revoca refresh tokens)
curl -s -o /dev/null -w "%{http_code}\n" \
  -X DELETE http://localhost:3000/api/auth/session \
  -H "Origin: http://localhost:3000"
```

## Pasos siguientes

1. Retención / borrado de documentos de Storage (Gate posterior).
2. No revertir approved/rejected desde el panel en este Gate.
