import { describe, expect, it } from "vitest";
import { applyFreshCartPrices, type FreshProduct } from "@/lib/cart-prices";
import type { CartItem } from "@/lib/store";

function product(overrides: Partial<FreshProduct> = {}): FreshProduct {
  return {
    id: "p1",
    name: "Plátano",
    description: "Fresco",
    price: 100,
    unit: "por lb",
    image: "https://img/platano.jpg",
    category: "Frutas",
    origin: "Santiago",
    stock: 10,
    inStock: true,
    visible: true,
    priceMargin: null,
    ...overrides,
  };
}

function line(overrides: Partial<CartItem> = {}): CartItem {
  return {
    product: { ...product(), availableMunicipalities: [] },
    quantity: 2,
    ...overrides,
  };
}

describe("actualizar precios del carrito", () => {
  it("cambia el precio y conserva la cantidad", () => {
    const items = [line()];
    const { items: next, changed } = applyFreshCartPrices(items, [
      product({ price: 150 }),
    ]);
    expect(changed).toBe(true);
    expect(next[0].product.price).toBe(150);
    expect(next[0].quantity).toBe(2);
  });

  it("sin cambios devuelve la misma lista para no re-renderizar", () => {
    const items = [line()];
    const { items: next, changed } = applyFreshCartPrices(items, [product()]);
    expect(changed).toBe(false);
    expect(next).toBe(items);
  });

  it("deja intactas las líneas de oferta", () => {
    const offerLine: CartItem = {
      ...line({ quantity: 1 }),
      product: { ...product({ id: "offer_1", price: 50 }), category: "Ofertas" },
      offer: {
        id: "o1",
        type: "combo",
        productId: "",
        endDate: "2030-01-01",
        price: 50,
      },
    };
    const { items: next, changed } = applyFreshCartPrices([offerLine], [
      product({ id: "offer_1", price: 999 }),
    ]);
    expect(changed).toBe(false);
    expect(next[0].product.price).toBe(50);
  });

  it("ignora productos que ya no están en el catálogo", () => {
    const items = [line()];
    const { items: next, changed } = applyFreshCartPrices(items, []);
    expect(changed).toBe(false);
    expect(next).toBe(items);
  });

  it("propaga también stock, disponibilidad y nombre", () => {
    const items = [line()];
    const { items: next } = applyFreshCartPrices(items, [
      product({ name: "Plátano maduro", stock: 0, inStock: false }),
    ]);
    expect(next[0].product.name).toBe("Plátano maduro");
    expect(next[0].product.stock).toBe(0);
    expect(next[0].product.inStock).toBe(false);
  });
});
