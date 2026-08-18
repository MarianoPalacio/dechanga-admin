# Changelog — DeChanga Admin

## Unreleased

### feat: listado, detalle y eliminación lógica de publicaciones

- Rutas `/jobs` y `/jobs/[id]` sobre la colección `jobs`.
- Paginación por cursor (`created_at DESC` + `startAfter`).
- Contacto `mailto` con asunto genérico.
- Soft-delete administrativo: `is_deleted`, `admin_deleted_at`, `admin_deleted_by`.
- Sin Pausar/Reactivar/Cancelar y sin cambios a `jobs.status`.

### fix: login sin submit nativo GET

- El formulario Firebase ya no puede enviar credenciales por GET a `/login?...` si falla JavaScript.
- Defensa: `method="post"`, `action="#"`, submit bloqueado hasta hidratación, mensaje `noscript`.
- Tests en `src/features/auth/schemas/login-form-defense.test.ts`.
