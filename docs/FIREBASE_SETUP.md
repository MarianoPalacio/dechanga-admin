# Firebase setup — DeChanga Admin

Guía **documental** (no ejecutar conexión a producción en esta etapa).

## Variables públicas (Client SDK)

| Variable                                   | Uso        |
| ------------------------------------------ | ---------- |
| `NEXT_PUBLIC_FIREBASE_API_KEY`             | Config web |
| `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`         | Auth       |
| `NEXT_PUBLIC_FIREBASE_PROJECT_ID`          | Proyecto   |
| `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET`      | Storage    |
| `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID` | Messaging  |
| `NEXT_PUBLIC_FIREBASE_APP_ID`              | App web    |

Solo estas pueden llegar al navegador. No incluyen Service Account ni private keys.

## Variables privadas (Admin SDK)

| Variable                | Uso                                       |
| ----------------------- | ----------------------------------------- |
| `FIREBASE_PROJECT_ID`   | Proyecto                                  |
| `FIREBASE_CLIENT_EMAIL` | Email de la Service Account               |
| `FIREBASE_PRIVATE_KEY`  | Clave privada (con `\n` escapados en env) |

Solo servidor. Nunca `NEXT_PUBLIC_`. Nunca en Client Components.

Al inicializar, el código reemplaza `\\n` por saltos de línea reales.

## Service Account

1. Crear (cuando se autorice) una Service Account con el mínimo privilegio necesario.
2. Descargar el JSON **fuera del repo**.
3. Mapear `project_id`, `client_email`, `private_key` a las variables privadas.
4. Rotar si se filtra. No commitear el JSON.

## Firebase Authentication

Flujo futuro previsto:

1. Login en cliente con Firebase Auth (email/password u otro proveedor aprobado).
2. Obtener ID Token.
3. Enviar el token al servidor (cookie/sesión segura; diseño en etapa siguiente).
4. Validar token con Admin SDK.
5. Verificar Custom Claim `admin === true`.
6. Renovar/forzar refresh del token del cliente **después** de asignar claims (si no, el token viejo no los incluye).

## Firebase Admin SDK

Usos previstos (servidor):

- `verifyIdToken`
- Lectura de custom claims
- Operaciones administrativas Firestore/Storage autorizadas

Inicialización: diferida en `src/lib/firebase/admin.ts`, reutilizando la app en hot reload.

## Custom Claim `admin=true`

- Fuente de verdad de autorización del panel.
- No usar `users.role` (`contratista` / `prestador`) para admins.
- Asignación de claims: proceso controlado (fuera o en etapa autorizada).
- Tras asignar: el usuario debe refrescar el ID Token.

## Separación de credenciales

```text
Navegador  → Client SDK + NEXT_PUBLIC_*
Servidor   → Admin SDK + FIREBASE_* (Service Account)
```

## Modo mock

`ADMIN_AUTH_MOCK_ENABLED=true` permite UI sin Firebase.  
Debe ser `false` (o ausente) en production. El código **bloquea** mock si `NODE_ENV === "production"`.

## Pasos futuros de conexión (orden sugerido)

1. Proyecto Firebase de **no producción** o proyecto dedicado de staging, si existe.
2. Completar `.env.local` (nunca en Git).
3. Probar init Client y Admin en desarrollo.
4. Implementar login real + validación servidor + claim admin.
5. Retirar el mock.
6. Solo entonces evaluar acceso controlado a datos de verificaciones.
7. Producción únicamente con aprobación explícita.
