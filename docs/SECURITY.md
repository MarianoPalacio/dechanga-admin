# Seguridad — DeChanga Admin

## Amenazas principales

1. Escalada de privilegios si solo se “oculta” la UI admin.
2. Filtración de Service Account / private key.
3. Exposición de documentos de identidad (DNI, selfies) vía URLs o logs.
4. Uso accidental del proyecto Firebase de producción.
5. Mock de autenticación habilitado en un entorno público.
6. Confundir `users.role` con autorización administrativa.
7. Convertir un ID Token antiguo en una sesión larga (session fixation / token replay).
8. CSRF sobre creación/destrucción de Session Cookie.
9. Borrado accidental o no autorizado de documentación en Storage.

## Retención de documentación (Gate 3.5)

- Solo Firebase Admin SDK (nunca Client SDK) para borrar.
- Prefijo de objeto restringido a `users/{uid}/…`.
- Dry-run por defecto en CLI; `--execute` explícito.
- Endpoint cron: secreto `RETENTION_CRON_SECRET` (header), comparación en tiempo constante, sin PII en respuesta.
- Logs sin DNI, URLs, tokens ni paths completos.
- UI no genera Signed URLs tras `documents_deleted_at`.

El borrado de Storage **no se puede revertir** desde este panel.

## No confiar solo en el frontend

Ocultar enlaces o páginas en React **no** es autorización.  
Toda ruta sensible debe revalidar sesión/token y claim admin en el **servidor**.

## Validación de ID Token (Gate 2.3)

El servidor verifica el ID Token con Firebase Admin SDK (`verifyIdToken`) en `POST /api/auth/session`.  
Rechazar tokens ausentes, inválidos o expirados (**401**).

Además se valida `auth_time`: la autenticación no puede tener más de **5 minutos** antes de emitir la Session Cookie de **8 horas** (**401**).

## Custom Claim `admin`

Además del token válido, exigir `admin === true` (**403** si falta).  
Sin ese claim, denegar aunque el usuario exista en Firebase Auth.

**Estado:** la API ya exige el claim; la **asignación** del primer administrador sigue pendiente (proceso humano).

## Protección de credenciales

- No hardcodear secretos.
- No commitear `.env` reales ni JSON de Service Account.
- Privadas solo en `src/lib/env/server.ts` y consumidores servidor.
- Rotación ante sospecha de filtración.
- Errores de configuración listan **nombres** de variables faltantes, nunca valores.

## Separación cliente / servidor

- Client SDK: operaciones de usuario explícitas.
- Admin SDK: nunca importar en Client Components ni exponer al bundle del navegador.
- Admin SDK solo en **runtime Node.js** (no Edge).
- Módulos exclusivos de servidor usan `import "server-only"`.

## Cookies

### Mock (desarrollo)

- Nombre: `dechanga_admin_mock_session`
- Payload Base64 **sin firma**; falsificable
- Solo con `ADMIN_AUTH_MOCK_ENABLED` y fuera de production
- No es autenticación segura

### Firebase Session Cookie (Gate 2.3)

- Dev: `dechanga_admin_session`
- Prod HTTPS: `__Host-dechanga_admin_session`
- TTL: **8 horas**
- Atributos: `httpOnly`, `sameSite=lax`, `path=/`, `secure` en production
- Emisión: `POST /api/auth/session`; borrado: `DELETE /api/auth/session`
- Nunca devolver el valor de la cookie ni el ID Token en JSON

## CSRF y orígenes

- Allowlist: `AUTH_ALLOWED_ORIGINS` (ej. `http://localhost:3000`)
- Helpers en `src/lib/auth/origins.ts`
- `POST`/`DELETE /api/auth/session` validan `Origin` (**403** si falta o no coincide)
- `SameSite` **no** es la única protección

## Formulario de login (submit nativo)

Sin JavaScript (o con hidratación fallida), un `<form>` sin `method` usa **GET** y puede dejar `email`/`password` en la URL, historial y logs.

Defensa en `LoginForm` (Firebase):

- `method="post"` y `action="#"` (nunca GET ni action hacia `/login` que procese credenciales).
- `preventDefault` en `onSubmit` cuando hay JS.
- Botón `type="button"` deshabilitado hasta que el cliente esté listo; luego `type="submit"`.
- `<noscript>` con: «Necesitás JavaScript habilitado para iniciar sesión.»
- Helpers en `src/features/auth/schemas/login-form-defense.ts`.

No hay endpoint POST que procese email/password; el flujo con JS sigue siendo Firebase Client → `POST /api/auth/session`.

## Revocación

- Logout normal: borrar Session Cookie (+ `signOut` en cliente). **No** revocar refresh tokens por defecto.
- Revocación fuerte (`revokeRefreshTokens` / `verifySessionCookie(..., true)`): reservada para incidentes o bajas de administrador.

## App Check

Fuera de alcance de Gate 2. Reevaluar más adelante si hay abuso de Auth.

## Riesgos de usar producción

- El panel comparte el proyecto Firebase de la app móvil en producción.
- No escribir Firestore/Storage, no crear usuarios, no tocar reglas/Functions sin aprobación.
- Gate 2.3 usa Firebase Auth Admin solo para Session Cookies (verify/create/clear). Sin Firestore/Storage.

## Documentos sensibles

- No renderizar ni loguear URLs firmadas de DNI/selfies sin necesidad.
- No listar paths internos en errores públicos.
- Gate 3.5 borra evidencias a los 3 días tras `reviewed_at` (ver ADR-020 / ARCHITECTURE).

## Política de logs

- Sin contraseñas, private keys ni tokens completos.
- Sin DNI, sin imágenes, sin datos personales innecesarios.
- Mensajes de error comprensibles sin detalle interno sensible.

## Publicaciones (eliminación administrativa)

- Solo Server Action + transacción Admin SDK. El cliente envía únicamente `jobId`.
- Soft-delete: `is_deleted`; no se borra el documento ni se cambia `status`.
- Auditoría: `admin_deleted_at`, `admin_deleted_by` (uid de sesión, nunca del body).
- `mailto` no persiste el mensaje; sin SMTP.
- Logs de jobs: sin título, email, foto ni descripción.
