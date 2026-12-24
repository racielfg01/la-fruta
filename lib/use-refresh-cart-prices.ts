"use client";

import { useEffect } from "react";
import { getPublicProductsByIds } from "@/app/actions/public";
import { applyFreshCartPrices } from "@/lib/cart-prices";
import { useCartStore } from "@/lib/store";

/**
 * Refresca contra el catálogo los precios de las líneas del carrito.
 *
 * El carrito vive en localStorage con una copia del producto: si el admin
 * cambió un precio, esa copia se queda vieja hasta que se vuelve a añadir.
 * Al abrir el carrito (o el checkout) se piden los productos actuales y se
 * actualizan las líneas sin tocar cantidades ni ofertas.
 */
export function useRefreshCartPrices(enabled = true) {
  const items = useCartStore((s) => s.items);
  const replaceItems = useCartStore((s) => s.replaceItems);
  const idsKey = items
    .filter((it) => !it.offer)
    .map((it) => it.product.id)
    .sort()
    .join(",");

  useEffect(() => {
    if (!enabled || !idsKey) return;
    let cancelled = false;
    getPublicProductsByIds(idsKey.split(","))
      .then((fresh) => {
        if (cancelled || fresh.length === 0) return;
        const result = applyFreshCartPrices(
          useCartStore.getState().items,
          fresh
        );
        if (result.changed) replaceItems(result.items);
      })
      .catch(() => {
        // Sin red se queda el snapshot local; el servidor recalcula al pedir.
      });
    return () => {
      cancelled = true;
    };
  }, [enabled, idsKey, replaceItems]);
}
