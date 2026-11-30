import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";

const page = readFileSync(new URL("./page.tsx", import.meta.url), "utf8");

describe("toast de confirmación del pedido", () => {
  test("avisa de que el pedido creado no se puede cancelar", () => {
    expect(page).toContain("Pedido creado correctamente");
    expect(page).toContain("Una vez creado, no se podrá cancelar.");
    expect(page).toContain("toast.success(");
  });

  test("se muestra antes de redirigir a la confirmación", () => {
    expect(page.indexOf("Pedido creado correctamente")).toBeLessThan(
      page.indexOf("`/order-confirmation")
    );
  });

  test("permanece visible arriba y se puede cerrar", () => {
    expect(page).toContain('position: "top-center"');
    expect(page).toContain("duration: 8000");
    expect(page).toContain("closeButton: true");
  });
});
