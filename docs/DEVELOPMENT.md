# Desarrollo — DeChanga Admin

## Flujo de ramas

```text
feature/*  →  desarrollos  →  main
```

- No commits directos a `main`.
- Esta fundación se trabaja en `feature/admin-foundation`.
- No push ni remote hasta autorización explícita.

## Archivos de orientación para agentes

- `.cursor/rules/dechanga-admin.mdc` — restricciones permanentes del producto (Firebase, Git, TypeScript).
- `AGENTS.md` — aviso de create-next-app sobre APIs de **esta** versión de Next.js (leer docs en `node_modules/next/dist/docs/`). No duplica las reglas de producto.

## Comandos

```bash
nvm use 22   # recomendado; solo sesión actual
npm install
npm run dev
npm run lint
npm run typecheck
npm run build
npm run format
npm run format:check
```

## Estándares TypeScript

- `strict: true`
- Sin `any` salvo autorización expresa
- Sin `@ts-ignore` para ocultar errores
- Preferir tipos explícitos en fronteras (env, sesión, schemas Zod)

## Convenciones de nombres

- Componentes: `PascalCase`
- Funciones/variables: `camelCase`
- Constantes de módulo: `camelCase` o `SCREAMING_SNAKE` solo para constantes verdaderamente globales
- Archivos de componentes: `PascalCase.tsx`
- Utilidades: `kebab-case.ts` o nombre descriptivo del módulo (`session.ts`)

## Manejo de errores

- Usar `AppError` para fallos operativos controlados
- No tragar excepciones en silencio
- No loguear secretos ni PII

## Validaciones

- Formularios y env con Zod
- Schemas en `features/*/schemas`
- Env separado: `lib/env/client.ts` vs `lib/env/server.ts`

## Checklist antes de cada commit

- [ ] Alcance acordado (sin features extra)
- [ ] Sin secretos en el diff
- [ ] `npm run lint` OK
- [ ] `npm run typecheck` OK
- [ ] `npm run build` OK
- [ ] Sin lecturas/escrituras Firebase no autorizadas
- [ ] Mock imposible de habilitar conceptualmente en production
- [ ] Docs actualizados si cambió arquitectura (`docs/`, `docs/DECISIONS.md`)
- [ ] Commit solo si el usuario lo pidió

## Autenticación en desarrollo

Ver README (modo mock) y `docs/DECISIONS.md` (ADR-004).
