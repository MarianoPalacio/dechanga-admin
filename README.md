# DeChanga Admin

Panel web administrativo independiente para operaciones internas de **DeChanga**.

No forma parte del proyecto FlutterFlow. No modifica la aplicación móvil.

## Estado actual

**Gate 2.4 — Login UI real** (Session Cookie + Client Auth):

- Login: email/contraseña → ID Token → `POST /api/auth/session` → `/verifications`
- Logout: `DELETE /api/auth/session` + `signOut`
- Protección server-side de rutas admin vía `getAdminSession()`
- Placeholder de verificaciones sin Firestore
- Mock solo si `ADMIN_AUTH_MOCK_ENABLED=true`

## Requisitos

- **Node.js:** `>=20.9.0` (recomendado: **22 LTS**)
- npm 10+
- En modo mock no se requieren credenciales Firebase

## Instalación

```bash
nvm use 22
npm install
cp .env.example .env.local
```

Para desarrollo local con mock:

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
| `npm run build`        | Build de producción         |
| `npm run format`       | Prettier (escribe)          |
| `npm run format:check` | Prettier (verifica)         |
| `npm start`            | Sirve el build              |

## Configuración del entorno

Ver `.env.example` y `docs/FIREBASE_SETUP.md`.

- `NEXT_PUBLIC_*`: Client SDK (navegador)
- `FIREBASE_*`: Admin SDK (solo servidor, Node.js)
- `AUTH_ALLOWED_ORIGINS`: orígenes permitidos (CSRF en Gate 2.3), separados por coma
- `ADMIN_AUTH_MOCK_ENABLED`: mock solo desarrollo; **prohibido en production**

## Sesión administrativa (preparada)

| Parámetro              | Valor                           |
| ---------------------- | ------------------------------- |
| Cookie (dev)           | `dechanga_admin_session`        |
| Cookie (prod HTTPS)    | `__Host-dechanga_admin_session` |
| TTL                    | **8 horas**                     |
| Cookie mock (separada) | `dechanga_admin_mock_session`   |

La Session Cookie de Firebase se implementa en Gate 2.3.

## Ejecución en modo mock

1. `ADMIN_AUTH_MOCK_ENABLED=true` en `.env.local`
2. `npm run dev`
3. Abrir `/login` e ingresar email/contraseña de forma (no se guardan)
4. Acceder a `/verifications`

## Advertencia de seguridad

- **Nunca** commits de Service Accounts, private keys ni `.env` con secretos
- El modo mock **no** es autenticación segura
- Este panel apunta al mismo proyecto Firebase de producción: no escribir datos ni crear usuarios sin aprobación
- Todavía no hay Custom Claims ni usuario administrador del panel

## Próximos pasos (Gate 2.4+)

1. Login UI real (Client Auth → `POST /api/auth/session`)
2. Asignación controlada del primer administrador (proceso humano)
3. Lectura controlada de verificaciones (solo con aprobación)

## Documentación

- [ARCHITECTURE.md](docs/ARCHITECTURE.md)
- [FIREBASE_SETUP.md](docs/FIREBASE_SETUP.md)
- [SECURITY.md](docs/SECURITY.md)
- [DEVELOPMENT.md](docs/DEVELOPMENT.md)
- [DECISIONS.md](docs/DECISIONS.md)
