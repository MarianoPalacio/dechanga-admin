/**
 * Precarga para scripts CLI: resuelve el paquete `server-only` al stub vacío.
 * Permite reutilizar `src/lib/firebase/admin.ts` sin duplicar credenciales.
 */

import Module from "node:module";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const emptyServerOnlyPath = join(dirname(fileURLToPath(import.meta.url)), "empty-server-only.cjs");

const moduleWithResolve = Module;

const originalResolveFilename = moduleWithResolve._resolveFilename;

moduleWithResolve._resolveFilename = function resolveFilenameWithServerOnlyStub(
  request,
  parent,
  isMain,
  options,
) {
  if (request === "server-only") {
    return emptyServerOnlyPath;
  }

  return originalResolveFilename.call(this, request, parent, isMain, options);
};

// Evita que el import quede marcado como no usado.
void require;
