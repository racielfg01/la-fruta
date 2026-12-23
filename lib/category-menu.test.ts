import { describe, expect, it } from "vitest";
import { menuCategories } from "@/lib/category-menu";

const ALL = ["Bebidas", "Cítricos", "Frutas", "Hortalizas", "Víveres"];

describe("categorías del menú", () => {
  it("sin selección muestra todas, en el orden recibido", () => {
    expect(menuCategories(ALL, [])).toEqual(ALL);
    expect(menuCategories(ALL, undefined)).toEqual(ALL);
    expect(menuCategories(ALL, null)).toEqual(ALL);
  });

  it("con selección muestra solo las elegidas y en su orden", () => {
    expect(menuCategories(ALL, ["Frutas", "Bebidas"])).toEqual([
      "Frutas",
      "Bebidas",
    ]);
  });

  it("ignora nombres que ya no existen como categoría", () => {
    expect(menuCategories(ALL, ["Frutas", "Borrada", "Víveres"])).toEqual([
      "Frutas",
      "Víveres",
    ]);
  });

  it("si todas las elegidas desaparecieron, cae a todas", () => {
    expect(menuCategories(ALL, ["Borrada", "Otra"])).toEqual(ALL);
  });

  it("no repite una categoría elegida dos veces", () => {
    expect(menuCategories(ALL, ["Frutas", "Frutas"])).toEqual(["Frutas"]);
  });
});
