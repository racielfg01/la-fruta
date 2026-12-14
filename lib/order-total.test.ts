import { describe, expect, it } from "vitest";
import { orderTotalCup } from "./order-total";

describe("orderTotalCup", () => {
  it("suma subtotal + envío", () => {
    expect(orderTotalCup(1000, 200)).toBe(1200);
  });

  it("trata valores ausentes/inválidos como 0 en envío", () => {
    expect(orderTotalCup(1000, NaN)).toBe(1000);
    expect(orderTotalCup(1000, undefined as unknown as number)).toBe(1000);
  });

  it("redondea el total a 2 decimales", () => {
    expect(orderTotalCup(99.995, 0)).toBe(100);
  });
});
