
/**
 * Declaraciones de tipos para hojas de estilo CSS.
 *
 * Permiten verificar TypeScript sin depender de los
 * archivos de declaraciones generados por Expo.
 */

/**
 * Módulos CSS utilizados por componentes web.
 */
declare module "*.module.css" {
  const classes: Readonly<Record<string, string>>;

  export default classes;
}

/**
 * Hojas de estilo globales.
 */
declare module "*.css" {}
