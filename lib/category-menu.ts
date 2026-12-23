/**
 * Categorías que se ven en el menú de la tienda.
 *
 * `elegidas` es la lista guardada en Configuración (nombre y orden). Si está
 * vacía, el menú muestra todas las categorías en el orden en que llegan.
 * Los nombres que ya no existen como categoría se descartan para no dejar
 * huecos; si ninguno sobrevive, se muestran todas.
 */
export function menuCategories(
  todas: string[],
  elegidas?: string[] | null
): string[] {
  if (!elegidas || elegidas.length === 0) return todas;
  const vistas = new Set<string>();
  const salida: string[] = [];
  for (const nombre of elegidas) {
    if (vistas.has(nombre) || !todas.includes(nombre)) continue;
    vistas.add(nombre);
    salida.push(nombre);
  }
  return salida.length > 0 ? salida : todas;
}
