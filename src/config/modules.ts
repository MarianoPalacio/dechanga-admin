/**
 * Catálogo de módulos del panel administrativo.
 * Solo los módulos en true pueden exponerse en navegación o rutas.
 * Los módulos en false quedan reservados para etapas futuras.
 */

export const modules = {
  verifications: true,
  users: false,
  jobs: false,
  applications: false,
  reports: false,
  statistics: false,
  payments: false,
} as const;

export type AdminModuleName = keyof typeof modules;

/**
 * Indica si un módulo está habilitado en esta versión del producto.
 */
export function isModuleEnabled(moduleName: AdminModuleName): boolean {
  return modules[moduleName];
}
