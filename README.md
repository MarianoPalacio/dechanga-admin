# DeChanga Admin

Panel web administrativo independiente para operaciones internas de **DeChanga**.

No forma parte del proyecto FlutterFlow. No modifica la aplicación móvil.

## Estado actual

**Gate 3.1 — Listado de verificaciones pendientes (solo lectura):**

- Auth administrativa con Firebase Session Cookie + claim `admin=true`
- `/verifications` lista documentos `identity_verifications` con `status == "pending_review"`
- Lectura vía Firebase Admin SDK (collection group), límite 50
- Sin aprobar/rechazar, sin Storage, sin edición de usuarios

## Requisitos

- **Node.js:** `>=20.9.0` (recomendado: **22 LTS**)
- npm 10+
- Credenciales Firebase Client + Admin configuradas (salvo modo mock)

## Instalación

```bash
nvm use 22
npm install
cp .env.example .env.local
```

Para desarrollo local con mock (sin Firestore real):

```bash
ADMIN_AUTH_MOCK_ENABLED=true
AUTH_ALLOWED_ORIGINS=http://localhost:3000
```

Cuando el mock esté apagado, son obligatorias todas las variables `NEXT_PUBLIC_FIREBASE_*`, `FIREBASE_*` y `AUTH_ALLOWED_ORIGINS`.

No pegues secretos reales en el repositorio. No modifiques archivos versionados con claves.

## Comandos

| Comando                | Descripción                 |
| ---------------------- | --------------------------- |
| `npm run dev`          | Servidor de desarrollo      |
| `npm run lint`         | ESLint                      |
| `npm run typecheck`    | TypeScript (`tsc --noEmit`) |
| `npm run test`         | Tests unitarios (`tsx`)     |
| `npm run build`        | Build de producción         |
| `npm run format`       | Prettier (escribe)          |
| `npm run format:check` | Prettier (verifica)         |
| `npm start`            | Sirve el build              |

## Configuración del entorno

Ver `.env.example` y `docs/FIREBASE_SETUP.md`.

- `NEXT_PUBLIC_*`: Client SDK (navegador)
- `FIREBASE_*`: Admin SDK (solo servidor, Node.js)
- `AUTH_ALLOWED_ORIGINS`: orígenes permitidos (CSRF), separados por coma
- `ADMIN_AUTH_MOCK_ENABLED`: mock solo desarrollo; **prohibido en production**

## Sesión administrativa

| Parámetro              | Valor                           |
| ---------------------- | ------------------------------- |
| Cookie (dev)           | `dechanga_admin_session`        |
| Cookie (prod HTTPS)    | `__Host-dechanga_admin_session` |
| TTL                    | **8 horas**                     |
| Cookie mock (separada) | `dechanga_admin_mock_session`   |

## Verificaciones pendientes (Gate 3.1)

| Aspecto        | Valor                                                                 |
| -------------- | --------------------------------------------------------------------- |
| Ruta UI        | `/verifications`                                                      |
| Colección      | collection group `identity_verifications` (`users/{uid}/…`)           |
| Filtro         | `status == "pending_review"`                                          |
| Límite         | 50                                                                    |
| Orden          | en memoria (fecha de envío desc.)                                     |
| Datos de usuario | batch `users/{uid}` (nombre/email)                                 |

Documento de prueba seguro (Firestore Console), sin DNI ni imágenes reales:

```text
users/{test-user-id}/identity_verifications/{auto-id}
{
  uid: "test-user-id",
  status: "pending_review",
  privacy_accepted: true,
  privacy_accepted_at: <Timestamp actual>,
  terms_accepted: true,
  terms_accepted_at: <Timestamp actual>
}
```

Opcional en `users/{test-user-id}`: `email`, `first_name`, `last_name` (campos tolerantes; no asumir un único naming).

## Validación manual sugerida

1. `npm run dev`
2. Login con admin real (`ADMIN_AUTH_MOCK_ENABLED=false`)
3. Abrir `/verifications`
4. Confirmar solo filas con estado pendiente de revisión
5. Sin datos: mensaje “No hay verificaciones pendientes.”
6. Documento con campos faltantes: fila usable sin romper la pantalla
7. Recargar: sesión persiste
8. Cerrar sesión
9. Acceso directo a `/verifications` sin cookie → `/login`

## Advertencia de seguridad

- **Nunca** commits de Service Accounts, private keys ni `.env` con secretos
- El modo mock **no** es autenticación segura
- Este panel apunta al mismo proyecto Firebase de producción: no escribir datos ni crear usuarios sin aprobación
- No mostrar DNI, fotos ni URLs sensibles en el listado

## Próximos pasos

1. Detalle de verificación (`/verifications/[id]`)
2. Aprobar / rechazar (otro Gate, con política de conservación)
3. No acceder a Storage hasta Gate explícito

## Documentación

- [ARCHITECTURE.md](docs/ARCHITECTURE.md)
- [FIREBASE_SETUP.md](docs/FIREBASE_SETUP.md)
- [SECURITY.md](docs/SECURITY.md)
- [DEVELOPMENT.md](docs/DEVELOPMENT.md)
- [DECISIONS.md](docs/DECISIONS.md)
