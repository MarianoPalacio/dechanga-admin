# Publicaciones administrativas (`jobs`)

Alcance **implementado**: listado, detalle, contactar usuario y eliminación lógica.

Fuera de alcance (no implementar): Pausar, Reactivar, Cancelar, nuevos valores de `jobs.status`, cambios en Flutter.

## Modelo

Colección: `jobs/{jobId}`.

`status` (producto, no se escribe desde el panel): `pending` | `rejected` | `finished`.

Visibilidad móvil: campo existente `is_deleted`.

Auditoría admin al ocultar:

- `is_deleted = true`
- `admin_deleted_at = serverTimestamp()`
- `admin_deleted_by = uid del administrador`

No se usa `admin_moderation_status`.

## Consulta del listado

```
jobs.orderBy("created_at", "desc").limit(51)
```

Si hay cursor: `startAfter(snapshot del jobId)` + el mismo `orderBy`.

Índice: single-field `created_at` DESC (automático). Sin compuesto nuevo. Sin tocar `identity_verifications`.

Dueños: `getAll(users/{created_by})`.

**Dependencia:** el listado solo incluye documentos con `created_at` interpretable. Auditoría de producción (2026-08-18): 25 jobs, 25 con `created_at` válido, 0 sin el campo. Se mantiene `orderBy("created_at")` sin fallback.

## Eliminación

Transacción: leer job → evaluar → update solo esos tres campos (o no-op si ya `is_deleted`).

No permitido:

- `status == finished`
- `isTaken == true` (trabajo en curso; no tocar negotiation/payments)

Idempotente si ya está eliminada.

No se modifican applications, negotiation, payments, usuarios ni verificaciones.

## Riesgo residual Flutter

Hay índices de producción que incluyen `is_deleted`, evidencia indirecta de consultas móviles. No tenemos el código FlutterFlow para demostrar que **todas** las pantallas filtran ese campo.
