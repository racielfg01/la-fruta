import type { CartItem, Product } from "./store";

/** Campos del producto que basta con refrescar cuando el admin cambia algo. */
export interface FreshProduct {
  id: string;
  name: string;
  description: string;
  price: number;
  unit: string;
  image: string;
  category: string;
  origin: string;
  stock: number;
  inStock: boolean;
  visible: boolean;
  priceMargin?: number | null;
}

/**
 * Aplica los datos frescos del catálogo a las líneas del carrito.
 *
 * El carrito guarda una copia del producto en el navegador; si el admin
 * cambia el precio, esa copia queda vieja. Aquí se sustituyen solo los campos
 * que vienen del catálogo, conservando cantidad, oferta y el resto del
 * snapshot. Si nada cambió devuelve la misma lista (no dispara re-render).
 *
 * Las líneas de oferta no se tocan: su precio es el de la oferta.
 */
export function applyFreshCartPrices(
  items: CartItem[],
  fresh: FreshProduct[]
): { items: CartItem[]; changed: boolean } {
  if (fresh.length === 0 || items.length === 0) {
    return { items, changed: false };
  }
  const byId = new Map(fresh.map((p) => [p.id, p]));
  let changed = false;

  const next = items.map((item) => {
    if (item.offer) return item;
    const p = byId.get(item.product.id);
    if (!p) return item;
    const old = item.product;
    const same =
      old.name === p.name &&
      old.description === p.description &&
      old.price === p.price &&
      old.unit === p.unit &&
      old.image === p.image &&
      old.category === p.category &&
      old.origin === p.origin &&
      old.stock === p.stock &&
      old.inStock === p.inStock &&
      old.visible === p.visible &&
      (old.priceMargin ?? null) === (p.priceMargin ?? null);
    if (same) return item;

    changed = true;
    const product: Product = {
      ...old,
      name: p.name,
      description: p.description,
      price: p.price,
      unit: p.unit,
      image: p.image,
      category: p.category,
      origin: p.origin,
      stock: p.stock,
      inStock: p.inStock,
      visible: p.visible,
      priceMargin: p.priceMargin ?? null,
    };
    return { ...item, product };
  });

  return { items: changed ? next : items, changed };
}
