# DeChanga Admin

Panel web administrativo independiente para operaciones internas de **DeChanga**.

No forma parte del proyecto FlutterFlow. No modifica la aplicación móvil.

## Estado actual

**Listado y moderación de publicaciones (`jobs`):**

- `/jobs` (cursor `created_at DESC`) y `/jobs/[id]`
- Contacto por `mailto` (sin SMTP)
- Ocultar: `is_deleted=true` + auditoría admin (sin borrar el documento)

**Gate 3.5 — Retención de documentación sensible:**

- Historial/filtros (3.4), detalle, aprobar/rechazar (3.3)
- CLI de retención con dry-run por defecto
- Endpoint cron opcional con `RETENTION_CRON_SECRET`
- UI de detalle: mensaje si `documents_deleted_at` (sin Signed URLs)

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

## Comandos

| Comando | Descripción |
| ------- | ----------- |
| `npm run dev` | Servidor de desarrollo |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript |
| `npm run test` | Tests unitarios |
| `npm run build` | Build de producción |
| `npm run retention:create-fixture` | Crea fixture controlada (usuario + Storage + verificación) |
| `npm run retention:delete-fixture` | Elimina solo la fixture de retención |
| `npm run retention:documents -- --dry-run` | Simula borrado Storage (sin writes) |
| `npm run retention:documents -- --execute --only-uid=<uid>` | Ejecuta borrado real acotado a un uid |

## Retención (Gate 3.5)

Elegibles: `approved`/`rejected` con `reviewed_at` ≥ 3 días (UTC), sin `documents_deleted_at`.

Borra objetos bajo `users/{uid}/…` referenciados por `selfie_path` / `dni_photo_path`, marca `documents_deleted_at` y elimina campos de ruta.

**Nunca** ejecutar `--execute` sobre datos reales sin autorización y dry-run previo.
Para validar Gate 3.5: crear fixture → dry-run/`--execute` con `--only-uid` → revisar detalle → `retention:delete-fixture`.

Cron opcional: `POST /api/internal/retention/documents` + header `x-retention-cron-secret`.

## Despliegue (Lightsail)

Ver [DEPLOY_LIGHTSAIL.md](docs/DEPLOY_LIGHTSAIL.md) — Ubuntu 24.04, Node 22, Nginx, systemd, build **standalone**.

## Documentación

- [DEPLOY_LIGHTSAIL.md](docs/DEPLOY_LIGHTSAIL.md)
- [ARCHITECTURE.md](docs/ARCHITECTURE.md)
- [FIREBASE_SETUP.md](docs/FIREBASE_SETUP.md)
- [DECISIONS.md](docs/DECISIONS.md)
- [SECURITY.md](docs/SECURITY.md)
- [JOBS_MODERATION_PROPOSAL.md](docs/JOBS_MODERATION_PROPOSAL.md)
