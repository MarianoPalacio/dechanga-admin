# Despliegue en AWS Lightsail — DeChanga Admin

Guía operativa para **Ubuntu 24.04 LTS**, **Node.js 22 LTS**, **Nginx**, **systemd**, sin Docker.  
Acceso inicial por **IP pública** (sin dominio). Panel de **uso interno**.

> Esta guía **no** despliega automáticamente: describe pasos manuales y plantillas en `deploy/`.

---

## Resumen del stack

| Componente | Rol |
| ---------- | --- |
| Nginx | Termina HTTP (y HTTPS futuro), proxy a la app |
| systemd `dechanga-admin` | Proceso Next.js standalone en `127.0.0.1:3000` |
| systemd timer `dechanga-retention` | Lote diario de retención vía API interna |
| Usuario Linux `dechanga-admin` | Ejecuta la app sin root |
| `/etc/dechanga-admin/dechanga-admin.env` | Variables de entorno (permisos `600`) |

---

## Requisitos del proyecto (auditoría)

Comandos soportados en el repositorio:

| Comando | Uso en servidor |
| ------- | --------------- |
| `npm ci --include=dev` | Instalación reproducible **incluyendo** `devDependencies` (p. ej. `@tailwindcss/postcss`). Obligatorio aunque `NODE_ENV=production`. |
| `npm run build` | Con env de producción cargado (`NEXT_PUBLIC_*` se embeben en build time). Genera `.next/` + **standalone**. |
| `npm run start` | Arranque clásico (`next start`) — **no** usado en systemd |
| `npm run start:standalone` | Arranque local equivalente a producción (`node .next/standalone/server.js`) |

**Node.js 22 LTS** es compatible (`engines`: `>=20.9.0`; Next.js 16.2.x probado en 22).

Build con `output: "standalone"` (`next.config.ts`): empaqueta dependencias de runtime y reduce la superficie en disco frente a `next start` sobre `node_modules` completo.

---

## 1. Preparar la instancia Lightsail

1. Crear instancia **Ubuntu 24.04 LTS** (tamaño acorde al tráfico interno).
2. Abrir en firewall Lightsail:
   - **22/tcp** (SSH, restringir origen si es posible)
   - **80/tcp** (HTTP vía Nginx)
   - **443/tcp** (cuando habiliten HTTPS)
3. **No** exponer el puerto **3000** públicamente; solo localhost + Nginx.

### Paquetes base

```bash
sudo apt update
sudo apt install -y git nginx curl build-essential
```

### Node.js 22 LTS (NodeSource)

```bash
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt install -y nodejs
node -v   # debe ser v22.x
npm -v
```

---

## 2. Usuario dedicado y directorios

```bash
sudo useradd --system --home-dir /var/www/dechanga-admin --shell /usr/sbin/nologin dechanga-admin || true
sudo mkdir -p /var/www/dechanga-admin
sudo mkdir -p /etc/dechanga-admin
sudo chown -R dechanga-admin:dechanga-admin /var/www/dechanga-admin
sudo chmod 750 /etc/dechanga-admin
```

Clonar el repositorio (rama acordada, p. ej. `deploy/lightsail` o `main` tras merge):

```bash
sudo -u dechanga-admin git clone https://github.com/MarianoPalacio/dechanga-admin.git /var/www/dechanga-admin
cd /var/www/dechanga-admin
sudo -u dechanga-admin git checkout deploy/lightsail
```

---

## 3. Variables de entorno de producción

Plantilla: `deploy/env/dechanga-admin.env.example`.

```bash
sudo cp deploy/env/dechanga-admin.env.example /etc/dechanga-admin/dechanga-admin.env
sudo chmod 600 /etc/dechanga-admin/dechanga-admin.env
sudo chown root:dechanga-admin /etc/dechanga-admin/dechanga-admin.env
```

Editar con valores reales (nunca commitear):

| Variable | Obligatoria | Descripción |
| -------- | ----------- | ----------- |
| `NODE_ENV` | sí | `production` |
| `PORT` | sí | `3000` (solo localhost) |
| `HOSTNAME` | sí | `127.0.0.1` (no escuchar en interfaces públicas) |
| `ADMIN_AUTH_MOCK_ENABLED` | sí | **`false`** — en `production` el código **rechaza** `true` |
| `AUTH_ALLOWED_ORIGINS` | sí | Origen **exacto** del navegador (ver sección CSRF) |
| `NEXT_PUBLIC_FIREBASE_*` | sí | Config cliente Firebase |
| `FIREBASE_PROJECT_ID` | sí | Admin SDK |
| `FIREBASE_CLIENT_EMAIL` | sí | Service account |
| `FIREBASE_PRIVATE_KEY` | sí | Clave privada con `\n` escapados |
| `RETENTION_CRON_SECRET` | recomendado | Secreto largo para cron de retención |

### `AUTH_ALLOWED_ORIGINS` con IP pública

La Session API compara el header `Origin` con coincidencia **exacta** (`src/lib/auth/origins.ts`).

Ejemplos válidos:

- HTTP (solo pruebas): `AUTH_ALLOWED_ORIGINS=http://203.0.113.10`
- HTTPS (recomendado): `AUTH_ALLOWED_ORIGINS=https://203.0.113.10`
- Varios orígenes (coma, sin espacios extra): `https://203.0.113.10,https://admin.ejemplo.com`

Debe coincidir con lo que el usuario escribe en la barra de direcciones (esquema, host, puerto si no es 80/443).

### Modo mock en producción

Con `NODE_ENV=production`, `ADMIN_AUTH_MOCK_ENABLED=true` provoca error al arrancar (`MOCK_AUTH_FORBIDDEN_IN_PRODUCTION`).  
En producción usar siempre Firebase real + claim `admin=true`.

---

## 4. Build de la aplicación

**Importante (Lightsail / producción):**

1. Con `NODE_ENV=production`, `npm ci` **omite** `devDependencies` por defecto. El build de este proyecto **requiere** `@tailwindcss/postcss` y otras deps de desarrollo → usar siempre `npm ci --include=dev`.
2. Las variables `NEXT_PUBLIC_FIREBASE_*` se **incrustan en el bundle en build time**. Deben estar presentes al ejecutar `npm run build` (no alcanza con cargarlas solo en systemd al arrancar).

Como usuario con acceso al env de producción (quien pueda leer `/etc/dechanga-admin/dechanga-admin.env`):

```bash
cd /var/www/dechanga-admin

# 1) Dependencias (incluir devDependencies aunque NODE_ENV=production)
sudo -u dechanga-admin npm ci --include=dev

# 2) Cargar entorno de producción ANTES del build
set -a
source /etc/dechanga-admin/dechanga-admin.env
set +a

# Comprobar que las públicas están definidas (no imprimir secretos)
test -n "$NEXT_PUBLIC_FIREBASE_API_KEY"
test -n "$NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN"
test -n "$NEXT_PUBLIC_FIREBASE_PROJECT_ID"
test -n "$NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET"
test -n "$NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID"
test -n "$NEXT_PUBLIC_FIREBASE_APP_ID"

# 3) Validar que sudo -E conserva NEXT_PUBLIC_* para el usuario de la app
sudo -u dechanga-admin -E env | grep '^NEXT_PUBLIC_FIREBASE_PROJECT_ID='

# 4) Build (hereda el entorno del shell actual vía -E)
sudo -u dechanga-admin -E npm run build

# 5) Validar salida standalone
test -f .next/standalone/server.js

# 6) Assets: limpiar copias anteriores y copiar con cp -a
sudo -u dechanga-admin rm -rf .next/standalone/public
sudo -u dechanga-admin rm -rf .next/standalone/.next/static
sudo -u dechanga-admin cp -a public .next/standalone/public
sudo -u dechanga-admin mkdir -p .next/standalone/.next
sudo -u dechanga-admin cp -a .next/static .next/standalone/.next/static
test -d .next/standalone/.next/static
```

### Si `sudo -E` no conserva las variables

En algunos servidores `sudo` resetea el entorno aunque se pase `-E` (p. ej. `env_reset` / lista restrictiva en `sudoers`). Usar entonces:

```bash
cd /var/www/dechanga-admin
sudo -u dechanga-admin npm ci --include=dev

sudo bash -lc '
set -a
source /etc/dechanga-admin/dechanga-admin.env
set +a
cd /var/www/dechanga-admin
test -n "$NEXT_PUBLIC_FIREBASE_PROJECT_ID"
sudo -u dechanga-admin -E npm run build
test -f .next/standalone/server.js
sudo -u dechanga-admin rm -rf .next/standalone/public
sudo -u dechanga-admin rm -rf .next/standalone/.next/static
sudo -u dechanga-admin cp -a public .next/standalone/public
sudo -u dechanga-admin mkdir -p .next/standalone/.next
sudo -u dechanga-admin cp -a .next/static .next/standalone/.next/static
test -d .next/standalone/.next/static
'
```

Verificación opcional del proceso (con env cargado):

```bash
set -a && source /etc/dechanga-admin/dechanga-admin.env && set +a
sudo -u dechanga-admin -E npm run start:standalone
# curl -sS -o /dev/null -w "%{http_code}" http://127.0.0.1:3000/login
```

---

## 5. systemd — aplicación

Plantilla: `deploy/dechanga-admin.service`.

```bash
sudo cp deploy/dechanga-admin.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable dechanga-admin
sudo systemctl start dechanga-admin
sudo systemctl status dechanga-admin
```

- **Usuario:** `dechanga-admin`
- **Puerto:** `3000` (variable `PORT`)
- **Restart:** `always`
- **EnvironmentFile:** `/etc/dechanga-admin/dechanga-admin.env`

---

## 6. Nginx

Plantilla: `deploy/nginx/dechanga-admin.conf`.

1. Reemplazar `YOUR_PUBLIC_IP` por la IP elástica.
2. Instalar sitio:

```bash
sudo cp deploy/nginx/dechanga-admin.conf /etc/nginx/sites-available/dechanga-admin
sudo ln -sf /etc/nginx/sites-available/dechanga-admin /etc/nginx/sites-enabled/
sudo rm -f /etc/nginx/sites-enabled/default   # si no se usa el sitio default
sudo nginx -t
sudo systemctl reload nginx
```

Acceso: `http://YOUR_PUBLIC_IP/login`

---

## 7. Retención documental (timer)

Plantillas: `deploy/dechanga-retention.service`, `deploy/dechanga-retention.timer`.

El timer llama `POST /api/internal/retention/documents` en localhost (no requiere `tsx` en producción).

```bash
sudo cp deploy/dechanga-retention.service deploy/dechanga-retention.timer /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable dechanga-retention.timer
sudo systemctl start dechanga-retention.timer
systemctl list-timers | grep dechanga
```

Prueba manual:

```bash
sudo systemctl start dechanga-retention.service
journalctl -u dechanga-retention -n 50 --no-pager
```

---

## 8. Cookies y transición IP → dominio

Comportamiento actual (`src/config/auth.ts`):

| Entorno | Cookie | Secure |
| ------- | ------ | ------ |
| `NODE_ENV !== production` | `dechanga_admin_session` | no (HTTP local) |
| `NODE_ENV === production` | `__Host-dechanga_admin_session` | **sí** |

Implicaciones:

1. **`__Host-`** exige `Secure`, `Path=/` y **sin** atributo `Domain`.
2. Los navegadores **no** guardan cookies `Secure` sobre **HTTP** plano.
3. Con solo `http://IP` y `NODE_ENV=production`, el login puede fallar tras el POST de sesión.

**Recomendación para Lightsail sin dominio:** terminar **HTTPS** en Nginx (certificado autofirmado para uso interno, o CA interna) y usar `AUTH_ALLOWED_ORIGINS=https://IP`.

**Al migrar a dominio:**

1. Obtener certificado (Let's Encrypt) para el FQDN.
2. Actualizar `server_name` y bloque `listen 443 ssl` en Nginx.
3. Cambiar `AUTH_ALLOWED_ORIGINS` a `https://admin.tudominio.com` (coincidencia exacta).
4. Agregar el dominio en Firebase Auth → dominios autorizados si aplica.
5. No hace falta cambiar nombres de cookie: `__Host-` sigue siendo válido en HTTPS con dominio.
6. Redirigir HTTP → HTTPS en Nginx.

---

## 9. Logs

```bash
# Aplicación
journalctl -u dechanga-admin -f
journalctl -u dechanga-admin --since "1 hour ago"

# Retención
journalctl -u dechanga-retention -n 100 --no-pager

# Nginx
sudo tail -f /var/log/nginx/access.log
sudo tail -f /var/log/nginx/error.log
```

Los logs de aplicación **no** deben incluir DNI, URLs firmadas ni secretos (política en `docs/SECURITY.md`).

---

## 10. Actualización (release)

```bash
cd /var/www/dechanga-admin
sudo -u dechanga-admin git fetch origin
sudo -u dechanga-admin git checkout <rama-release>
sudo -u dechanga-admin git pull --ff-only

sudo -u dechanga-admin npm ci --include=dev

set -a
source /etc/dechanga-admin/dechanga-admin.env
set +a

# Confirmar que sudo -E conserva NEXT_PUBLIC_* (si falla, usar el bloque sudo bash -lc de la §4)
sudo -u dechanga-admin -E env | grep '^NEXT_PUBLIC_FIREBASE_PROJECT_ID='

sudo -u dechanga-admin -E npm run build
test -f .next/standalone/server.js

sudo -u dechanga-admin rm -rf .next/standalone/public
sudo -u dechanga-admin rm -rf .next/standalone/.next/static
sudo -u dechanga-admin cp -a public .next/standalone/public
sudo -u dechanga-admin mkdir -p .next/standalone/.next
sudo -u dechanga-admin cp -a .next/static .next/standalone/.next/static
test -d .next/standalone/.next/static

sudo systemctl restart dechanga-admin
sudo systemctl status dechanga-admin --no-pager
curl -fsS -o /dev/null -w "Login HTTP: %{http_code}\n" https://54.207.67.90/login
sudo journalctl -u dechanga-admin -n 50 --no-pager
```

Comprobar `/login` y una verificación de prueba. Si el `curl` a la IP pública no aplica en otro entorno, sustituir la URL por el origen real del panel.

---

## 11. Rollback

1. Anotar el commit desplegado: `git rev-parse HEAD`.
2. Volver al commit anterior estable:

```bash
cd /var/www/dechanga-admin
sudo -u dechanga-admin git checkout <commit-o-tag-anterior>
sudo -u dechanga-admin npm ci --include=dev

set -a
source /etc/dechanga-admin/dechanga-admin.env
set +a

sudo -u dechanga-admin -E env | grep '^NEXT_PUBLIC_FIREBASE_PROJECT_ID='
sudo -u dechanga-admin -E npm run build
test -f .next/standalone/server.js

sudo -u dechanga-admin rm -rf .next/standalone/public
sudo -u dechanga-admin rm -rf .next/standalone/.next/static
sudo -u dechanga-admin cp -a public .next/standalone/public
sudo -u dechanga-admin mkdir -p .next/standalone/.next
sudo -u dechanga-admin cp -a .next/static .next/standalone/.next/static

sudo systemctl restart dechanga-admin
sudo systemctl status dechanga-admin --no-pager
curl -fsS -o /dev/null -w "Login HTTP: %{http_code}\n" https://54.207.67.90/login
sudo journalctl -u dechanga-admin -n 50 --no-pager
```

3. Si el fallo es de **configuración**, restaurar backup de `/etc/dechanga-admin/dechanga-admin.env` y `sudo systemctl restart dechanga-admin`.
4. Nginx: restaurar versión anterior de `sites-available/dechanga-admin` y `sudo nginx -t && sudo systemctl reload nginx`.

Mantener al menos un tag o commit conocido estable antes de cada despliegue.

---

## 12. Checklist pre-go-live

- [ ] `ADMIN_AUTH_MOCK_ENABLED=false`
- [ ] `NODE_ENV=production`
- [ ] Firebase Admin + Client configurados
- [ ] Primer admin con claim `admin=true` (`npm run admin:set-claim` desde estación segura, no en producción pública sin control)
- [ ] `AUTH_ALLOWED_ORIGINS` coincide con URL real del panel
- [ ] HTTPS habilitado si se usa cookie de producción
- [ ] Puerto 3000 no expuesto en firewall Lightsail
- [ ] `RETENTION_CRON_SECRET` definido si se usa timer
- [ ] Build con `npm ci --include=dev` (no `npm ci` a secas si `NODE_ENV=production`)
- [ ] `/etc/dechanga-admin/dechanga-admin.env` cargado **antes** de `npm run build`
- [ ] `sudo -u dechanga-admin -E env | grep '^NEXT_PUBLIC_FIREBASE_PROJECT_ID='` muestra valor (o usar `sudo bash -lc`)
- [ ] Existe `.next/standalone/server.js` tras el build
- [ ] Copiados `public/` y `.next/static` dentro de `.next/standalone/` con `cp -a` tras limpiar copias previas
- [ ] `npm run lint`, `typecheck`, `test`, `build` OK en la revisión desplegada

---

## Referencias en el repo

- Plantillas: `deploy/`
- Seguridad: [SECURITY.md](./SECURITY.md)
- Firebase: [FIREBASE_SETUP.md](./FIREBASE_SETUP.md)
