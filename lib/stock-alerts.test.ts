import { describe, expect, test } from "vitest";
import {
  availableStockAlertCount,
  groupStockAlerts,
  normalizeStockAlertQuantity,
  type RawStockAlert,
} from "./stock-alerts";

function alert(overrides: Partial<RawStockAlert>): RawStockAlert {
  return {
    id: "a1",
    userId: "u1",
    userName: "Ana",
    userEmail: "ana@example.com",
    productId: "p1",
    productName: "Mango",
    quantity: 1,
    status: "waiting",
    createdAt: "2026-12-01T10:00:00.000Z",
    inStock: false,
    ...overrides,
  };
}

describe("normalizeStockAlertQuantity", () => {
  test("redondea hacia abajo y respeta el mínimo", () => {
    expect(normalizeStockAlertQuantity(3.9)).toBe(3);
    expect(normalizeStockAlertQuantity(0)).toBe(1);
    expect(normalizeStockAlertQuantity(-4)).toBe(1);
    expect(normalizeStockAlertQuantity("2")).toBe(2);
  });

  test("aplica el tope", () => {
    expect(normalizeStockAlertQuantity(10_000)).toBe(99);
  });

  test("valores basura caen a 1", () => {
    expect(normalizeStockAlertQuantity("mucho")).toBe(1);
    expect(normalizeStockAlertQuantity(null)).toBe(1);
  });
});

describe("groupStockAlerts", () => {
  test("agrupa por usuario y deja primero lo que ya está disponible", () => {
    const groups = groupStockAlerts([
      alert({ id: "a1", productName: "Mango" }),
      alert({ id: "a2", productName: "Aguacate", inStock: true }),
      alert({
        id: "b1",
        userId: "u2",
        userName: "Luis",
        userEmail: "luis@example.com",
        productName: "Piña",
      }),
    ]);

    expect(groups).toHaveLength(2);
    // El usuario con algo disponible va primero.
    expect(groups[0].userId).toBe("u1");
    expect(groups[0].items.map((item) => item.productName)).toEqual([
      "Aguacate",
      "Mango",
    ]);
    expect(groups[1].userId).toBe("u2");
  });

  test("dentro del usuario ordena por fecha descendente", () => {
    const groups = groupStockAlerts([
      alert({ id: "old", createdAt: "2026-11-01T10:00:00.000Z" }),
      alert({ id: "new", createdAt: "2026-12-10T10:00:00.000Z" }),
    ]);
    expect(groups[0].items.map((item) => item.id)).toEqual(["new", "old"]);
  });

  test("sin filas no hay grupos", () => {
    expect(groupStockAlerts([])).toEqual([]);
  });
});

describe("availableStockAlertCount", () => {
  test("cuenta solo las esperas que ya volvieron", () => {
    expect(
      availableStockAlertCount([
        alert({ inStock: true }),
        alert({ inStock: true }),
        alert({ inStock: false }),
      ])
    ).toBe(2);
  });
});
