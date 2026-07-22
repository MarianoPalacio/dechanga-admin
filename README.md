# DeChanga Admin

Panel web administrativo independiente para operaciones internas de **DeChanga**.

No forma parte del proyecto FlutterFlow. No modifica la aplicación móvil. En esta etapa no se conecta al Firebase de producción.

## Estado actual

Fundación técnica (etapa 1):

- Next.js App Router + TypeScript estricto + Tailwind CSS
- Módulos de Firebase Client/Admin preparados (inicialización diferida, sin conexión real)
- Validación de entorno con Zod
- Autenticación **mock** solo para desarrollo
- Login público y placeholder privado de verificaciones
- Documentación de arquitectura, seguridad y setup Firebase

## Requisitos

- **Node.js:** `>=20.9.0` (recomendado: **22 LTS**)
- npm 10+
- No se requieren credenciales Firebase para desarrollo en modo mock

## Instalación

```bash
# Usar Node 22 LTS en la sesión actual (ejemplo con nvm; no cambia el default global)
nvm use 22

npm install
cp .env.example .env.local
```

En `.env.local` para esta etapa alcanza con:

```bash
ADMIN_AUTH_MOCK_ENABLED=true
```

No pegues secretos reales en el repositorio.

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

- Variables `NEXT_PUBLIC_*`: Client SDK (navegador)
- Variables `FIREBASE_*`: Admin SDK (solo servidor)
- `ADMIN_AUTH_MOCK_ENABLED`: sesión simulada; **prohibida en production**

## Ejecución en modo mock

1. `ADMIN_AUTH_MOCK_ENABLED=true` en `.env.local`
2. `npm run dev`
3. Abrir `/login`
4. Ingresar cualquier email/contraseña de forma (la contraseña no se guarda)
5. Acceder a `/verifications` con cookie HTTP-only de desarrollo

## Advertencia de seguridad

- **Nunca** commits de Service Accounts, private keys ni `.env` con secretos
- El modo mock **no** es autenticación real
- No apuntar a producción hasta que el equipo lo autorice explícitamente

## Próximos pasos

1. Conectar Firebase Client Auth (sin usar producción hasta estar listo)
2. Validar ID Token con Admin SDK en servidor
3. Exigir Custom Claim `admin=true`
4. Sesión segura de servidor reemplazando el mock
5. Lectura controlada de `identity_verifications` (solo con aprobación)

## Documentación

- [ARCHITECTURE.md](docs/ARCHITECTURE.md)
- [FIREBASE_SETUP.md](docs/FIREBASE_SETUP.md)
- [SECURITY.md](docs/SECURITY.md)
- [DEVELOPMENT.md](docs/DEVELOPMENT.md)
- [DECISIONS.md](docs/DECISIONS.md)
