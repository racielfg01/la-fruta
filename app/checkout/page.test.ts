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

describe("confirmación antes de crear el pedido", () => {
  const aviso =
    "Una vez confirmado el pedido, no será posible cancelarlo, ya que a partir de ese momento comenzamos a asignar todos nuestros recursos para garantizar una entrega con la mejor calidad posible";

  test("muestra el aviso exacto en un diálogo de confirmación", () => {
    expect(page).toContain(aviso);
    expect(page).toContain("<AlertDialog");
    expect(page).toContain("<AlertDialogAction");
  });

  test("los botones abren el diálogo en vez de enviar el pedido directo", () => {
    expect(page).toContain("onSubmit={requestConfirmation}");
    expect(page).toContain("onClick={requestConfirmation}");
    expect(page).not.toContain("onClick={() => handleSubmit()}");
    expect(page).toContain("void handleSubmit()");
  });
});
