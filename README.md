# DeChanga Admin

Panel web administrativo independiente para operaciones internas de **DeChanga**.

No forma parte del proyecto FlutterFlow. No modifica la aplicación móvil.

## Estado actual

**Gate 3.2 — Detalle de verificación (solo lectura):**

- Auth administrativa con Firebase Session Cookie + claim `admin=true`
- `/verifications` lista `pending_review` (límite 50)
- `/verifications/[id]` detalle seguro con id opaco (`uid` + `verificationId`)
- Documentos vía Signed URLs temporales (5 minutos); DNI y UID enmascarados
- Sin aprobar/rechazar ni escritura en Firestore/Storage

## Requisitos

- **Node.js:** `>=20.9.0` (recomendado: **22 LTS**)
- npm 10+
- Credenciales Firebase Client + Admin configuradas (salvo modo mock)
- `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET` para firmar objetos de Storage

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

- `NEXT_PUBLIC_*`: Client SDK (navegador) + bucket Storage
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

## Verificaciones (Gate 3.1 + 3.2)

| Aspecto | Valor |
| ------- | ----- |
| Listado | `/verifications` — `pending_review`, límite 50 |
| Detalle | `/verifications/[id]` — id opaco base64url(`uid:verificationId`) |
| Path real | `users/{uid}/identity_verifications/{id}` |
| Storage | Signed URL read, TTL 5 min (no se reutiliza el token largo de FlutterFlow en la UI) |
| Privacidad | DNI/UID enmascarados; `force-dynamic` + `noStore`; robots noindex |

Campos reales auditados en verificación: `uid`, `status`, `dni_number`, `dni_photo_path`, `selfie_path`, `privacy_accepted`, `privacy_accepted_at`, `terms_accepted`, `terms_accepted_at`, `review_notes`.

En `users/{uid}` para nombre/email: `display_name`, `name`, `email` (no hay `first_name`/`last_name` ni fecha de nacimiento en docs muestreados). **No existe campo de dorso** en los documentos actuales.

## Validación manual sugerida

1. `npm run dev`
2. Login admin real
3. Abrir `/verifications`
4. Click en **Ver**
5. Verificar datos de usuario (nombre/email/UID enmascarado/DNI enmascarado)
6. Verificar estado y fechas
7. Verificar selfie y frente DNI (dorso puede figurar como no disponible)
8. Recargar detalle
9. Abrir URL directa sin cookie → `/login`
10. Id inválido / inexistente → 404
11. Si existe approved/rejected: detalle visible sin acciones

## Advertencia de seguridad

- **Nunca** commits de Service Accounts, private keys ni `.env` con secretos
- No loguear DNI, paths de Storage ni Signed URLs
- No cachear páginas de detalle

## Próximos pasos

1. Aprobar / rechazar (otro Gate)
2. Política de retención / borrado de documentos

## Documentación

- [ARCHITECTURE.md](docs/ARCHITECTURE.md)
- [FIREBASE_SETUP.md](docs/FIREBASE_SETUP.md)
- [SECURITY.md](docs/SECURITY.md)
- [DEVELOPMENT.md](docs/DEVELOPMENT.md)
- [DECISIONS.md](docs/DECISIONS.md)
