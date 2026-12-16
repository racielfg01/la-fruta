import { describe, expect, test } from "vitest";
import { deliverySlotLabel, normalizeDeliverySlot } from "./delivery-slot";

describe("normalizeDeliverySlot", () => {
  test("acepta las dos franjas válidas", () => {
    expect(normalizeDeliverySlot("morning")).toBe("morning");
    expect(normalizeDeliverySlot("afternoon")).toBe("afternoon");
  });

  test("descarta cualquier otro valor", () => {
    expect(normalizeDeliverySlot("")).toBe("");
    expect(normalizeDeliverySlot("noche")).toBe("");
    expect(normalizeDeliverySlot(null)).toBe("");
    expect(normalizeDeliverySlot(undefined)).toBe("");
    expect(normalizeDeliverySlot(3)).toBe("");
  });
});

describe("deliverySlotLabel", () => {
  test("traduce las franjas conocidas", () => {
    expect(deliverySlotLabel("morning")).toBe("Mañana");
    expect(deliverySlotLabel("afternoon")).toBe("Tarde");
  });

  test("sin franja no hay etiqueta", () => {
    expect(deliverySlotLabel("")).toBe("");
    expect(deliverySlotLabel(null)).toBe("");
    expect(deliverySlotLabel("otra")).toBe("");
  });
});
