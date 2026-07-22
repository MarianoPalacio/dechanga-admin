# Seguridad — DeChanga Admin

## Amenazas principales

1. Escalada de privilegios si solo se “oculta” la UI admin.
2. Filtración de Service Account / private key.
3. Exposición de documentos de identidad (DNI, selfies) vía URLs o logs.
4. Uso accidental del proyecto Firebase de producción.
5. Mock de autenticación habilitado en un entorno público.
6. Confundir `users.role` con autorización administrativa.

## No confiar solo en el frontend

Ocultar enlaces o páginas en React **no** es autorización.  
Toda ruta sensible debe revalidar sesión/token y claim admin en el **servidor**.

## Validación de ID Token (futuro)

El servidor debe verificar el ID Token con Firebase Admin SDK (`verifyIdToken`).  
Rechazar tokens ausentes, inválidos o expirados.

## Custom Claim `admin`

Además del token válido, exigir `admin === true`.  
Sin ese claim, denegar el acceso aunque el usuario exista en Firebase Auth.

## Protección de credenciales

- No hardcodear secretos.
- No commitear `.env` reales ni JSON de Service Account.
- Privadas solo en `src/lib/env/server.ts` y consumidores servidor.
- Rotación ante sospecha de filtración.

## Separación cliente / servidor

- Client SDK: operaciones de usuario explícitas.
- Admin SDK: nunca importar en Client Components ni exponer al bundle del navegador.
- Módulos exclusivos de servidor (`firebase/admin`, `env/server`, sesión/autorización) usan `import "server-only"`.

## Cookie mock de desarrollo (limitaciones)

La sesión mock actual usa una cookie HTTP-only cuyo valor es JSON en Base64 **sin firma ni HMAC**.

Implicaciones:

- El contenido **puede falsificarse** si alguien conoce el formato y puede fijar la cookie.
- **No** representa una autenticación segura ni un control de acceso de producción.
- Sirve **únicamente** para navegación y pruebas locales del panel.
- `ADMIN_AUTH_MOCK_ENABLED` está **bloqueado** cuando `NODE_ENV === "production"`.
- Será reemplazada por una sesión validada en servidor con Firebase Admin SDK (ID Token + Custom Claim `admin=true`).

No implementar firma de la cookie mock: el camino correcto es retirar el mock.

## Riesgos de usar producción

- Borrados o lecturas masivas irreversibles.
- Impacto en usuarios reales de la app móvil.
- Contaminación de datos de verificación.

Hasta nueva orden: **no conectar producción**.

## Documentos sensibles

- No renderizar ni loguear URLs firmadas de DNI/selfies sin necesidad.
- No listar paths internos en errores públicos.
- La política futura borra evidencias a las 72h tras review (ver ARCHITECTURE).

## Política de logs

- Sin contraseñas, private keys ni tokens completos.
- Sin DNI, sin imágenes, sin datos personales innecesarios.
- Mensajes de error comprensibles sin detalle interno sensible.
