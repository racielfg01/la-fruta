import { describe, expect, it, vi } from "vitest";

import { registerToastEmitter, toast } from "./toast";

describe("lib/toast", () => {
  it("encola los avisos hasta que hay Toaster y los vuelca en orden", () => {
    const emit = vi.fn();
    toast.success("primero");
    toast.error("segundo", { duration: 5000 });
    expect(emit).not.toHaveBeenCalled();

    const unregister = registerToastEmitter(emit);
    expect(emit).toHaveBeenNthCalledWith(1, "success", "primero", undefined);
    expect(emit).toHaveBeenNthCalledWith(2, "error", "segundo", { duration: 5000 });

    toast.info("directo");
    expect(emit).toHaveBeenNthCalledWith(3, "info", "directo", undefined);

    unregister();
    toast.warning("otra vez en cola");
    expect(emit).toHaveBeenCalledTimes(3);
  });
});
