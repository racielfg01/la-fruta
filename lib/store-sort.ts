/** Orden del catálogo. Módulo sin dependencias de UI. */
export type SortOption = "default" | "price-asc" | "price-desc" | "name";

export const SORT_LABELS: Record<SortOption, string> = {
  default: "Destacados",
  "price-asc": "Precio: menor a mayor",
  "price-desc": "Precio: mayor a menor",
  name: "Nombre A-Z",
};
