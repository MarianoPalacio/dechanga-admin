# Changelog — DeChanga Admin

## Unreleased

### fix: login sin submit nativo GET

- El formulario Firebase ya no puede enviar credenciales por GET a `/login?...` si falla JavaScript.
- Defensa: `method="post"`, `action="#"`, submit bloqueado hasta hidratación, mensaje `noscript`.
- Tests en `src/features/auth/schemas/login-form-defense.test.ts`.
