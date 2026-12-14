import { describe, expect, it } from "vitest";
import {
  displayProductCupPrice,
  effectiveCupPrice,
  effectiveMargin,
  orderItemPrice,
  currencyFinalCupPrice,
} from "./price-margin";

describe("effectiveMargin", () => {
  it("devuelve 0 cuando no hay margen global ni de producto", () => {
    expect(effectiveMargin({ globalMargin: null, productMargin: null })).toBe(0);
    expect(effectiveMargin({})).toBe(0);
  });

  it("usa el margen global cuando el producto no define uno", () => {
    expect(effectiveMargin({ globalMargin: 20, productMargin: null })).toBe(20);
  });

  it("el margen del producto sobrescribe el global", () => {
    expect(effectiveMargin({ globalMargin: 20, productMargin: 25 })).toBe(25);
    expect(effectiveMargin({ globalMargin: 20, productMargin: 0 })).toBe(0);
  });

  it("no permite márgenes negativos (los lleva a 0)", () => {
    expect(effectiveMargin({ globalMargin: -5, productMargin: null })).toBe(0);
    expect(effectiveMargin({ globalMargin: 20, productMargin: -1 })).toBe(0);
  });
});

describe("effectiveCupPrice", () => {
  it("aplica el margen global sobre el precio base CUP", () => {
    expect(effectiveCupPrice(1000, { globalMargin: 20 })).toBe(1200);
  });

  it("da prioridad al margen del producto frente al global", () => {
    expect(effectiveCupPrice(1000, { globalMargin: 20, productMargin: 10 })).toBe(1100);
  });

  it("sin margen devuelve el mismo precio base", () => {
    expect(effectiveCupPrice(850, { globalMargin: 0 })).toBe(850);
    expect(effectiveCupPrice(850, {})).toBe(850);
  });
});

describe("currencyFinalCupPrice", () => {
  it("aplica margen y luego descuento de moneda", () => {
    // base 1000, margen 20% => 1200, descuento 6% => 1128
    expect(currencyFinalCupPrice(1000, { globalMargin: 20 }, 6)).toBe(1128);
  });

  it("descuento 0 deja el precio con margen", () => {
    expect(currencyFinalCupPrice(1000, { globalMargin: 20 }, 0)).toBe(1200);
  });

  it("clamp de descuento fuera de rango", () => {
    expect(currencyFinalCupPrice(1000, { globalMargin: 20 }, -5)).toBe(1200);
    expect(currencyFinalCupPrice(1000, { globalMargin: 20 }, 200)).toBe(0);
  });
});

describe("orderItemPrice / displayProductCupPrice", () => {
  const cfg = { globalMargin: 20 };

  it("CUP sin descuento usa precio con margen", () => {
    expect(orderItemPrice(100, cfg, "CUP", 0)).toBe(120);
    expect(displayProductCupPrice(100, cfg, "CUP", 0)).toBe(120);
  });

  it("otra moneda aplica su descuento sobre el precio con margen", () => {
    // 100 + 20% = 120; USD 6% => 112.8
    expect(orderItemPrice(100, cfg, "USD", 6)).toBeCloseTo(112.8, 5);
    expect(displayProductCupPrice(100, cfg, "USD", 6)).toBeCloseTo(112.8, 5);
  });

  it("otra moneda con descuento 0 cobra precio con margen", () => {
    expect(orderItemPrice(100, cfg, "USD", 0)).toBe(120);
  });
});
