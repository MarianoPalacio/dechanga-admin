# Arquitectura — DeChanga Admin

## Contexto

DeChanga es una app móvil en producción (FlutterFlow) sobre Firebase Authentication, Cloud Firestore, Storage y Cloud Functions puntuales.

**DeChanga Admin** es un panel web Next.js independiente que, en el futuro, operará sobre el mismo proyecto Firebase sin modificar el código móvil ni inventar una API REST administrativa.

## Alcance actual

Incluye:

- Base Next.js + TypeScript + Tailwind
- Env validado (público/privado)
- Firebase Client/Admin preparados (sin conexión)
- Auth mock de desarrollo
- `/login` y `/verifications` (placeholder)
- Health check mínimo
- Documentación

No incluye: lectura/escritura Firestore/Storage, reglas, Functions, Custom Claims, aprobaciones, dashboard, pagos, ni módulos deshabilitados.

## Módulos

Definidos en `src/config/modules.ts`:

| Módulo        | Habilitado |
| ------------- | ---------- |
| verifications | sí         |
| users         | no         |
| jobs          | no         |
| applications  | no         |
| reports       | no         |
| statistics    | no         |
| payments      | no         |

Solo se implementan pantallas del módulo habilitado.

## Separación cliente / servidor

| Capa         | Ubicación                       | Uso                                |
| ------------ | ------------------------------- | ---------------------------------- |
| Client SDK   | `src/lib/firebase/client.ts`    | Auth de usuario, tokens (futuro)   |
| Admin SDK    | `src/lib/firebase/admin.ts`     | Tokens, claims, ops admin (futuro) |
| Env público  | `src/lib/env/client.ts`         | `NEXT_PUBLIC_*`                    |
| Env privado  | `src/lib/env/server.ts`         | Service Account, mock flag         |
| Sesión       | `src/lib/auth/session.ts`       | Abstracción reemplazable           |
| Autorización | `src/lib/auth/authorization.ts` | Guardas servidor                   |

## Estructura de carpetas (actual)

```text
src/
  app/
    (auth)/login/
    (admin)/verifications/
    api/health/
  components/layout/
  config/
  features/
    auth/components|services|schemas/
    verifications/components/
  lib/
    auth/ (session, authorization, types)
    env/
    errors/
    firebase/
docs/
.cursor/rules/
```

## Estructura futura documentada (aún no creada físicamente)

Cuando haga falta, se podrán agregar sin sobrearquitectura previa:

- `features/verifications/services/` — acceso Admin a verificaciones
- `features/verifications/types/` y `schemas/` — contratos de dominio
- `components/auth/` y `components/ui/` — piezas reutilizables
- `src/types/` — tipos compartidos transversales
- `scripts/` — solo con scripts reales versionados

## Estructura existente de Firestore (solo documentación)

No leer ni escribir en esta etapa.

```text
users/{uid}
users/{uid}/identity_verifications/{verificationId}
```

Campos actuales de verificación:

- `uid`
- `dni_number`
- `dni_photo_path`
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

## Política futura de conservación

Al aprobar o rechazar (futuro):

- `reviewed_at`
- `reviewed_by`
- `delete_scheduled_for`
- `documents_deleted_at`

Se conserva `dni_number`.  
A las 72h se eliminan de Storage solo los objetos de `dni_photo_path` y `selfie_path`, y luego se limpian esos campos en Firestore.  
**Nunca** eliminar toda la carpeta `users/{uid}/`.

La app móvil ignorará los campos adicionales.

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
