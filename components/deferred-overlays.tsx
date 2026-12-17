"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";

const DeferredToaster = dynamic(
  () => import("@/components/deferred-toaster").then((m) => m.DeferredToaster),
  { ssr: false }
);

const WaitlistQuantityDialog = dynamic(
  () =>
    import("@/components/waitlist-quantity-dialog").then(
      (m) => m.WaitlistQuantityDialog
    ),
  { ssr: false }
);

/**
 * Capa de overlays que no hace falta para el primer pintado: el Toaster
 * (sonner, ~12 KB gzip) y el diálogo de cantidad de la lista de espera (~7,5 KB
 * más Radix Dialog). Se descargan y montan cuando el usuario interactúa o
 * cuando la página queda ociosa, lo que ocurra antes.
 *
 * Mientras tanto, lib/toast encola los avisos para que no se pierda ninguno.
 */
export function DeferredOverlays() {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let idle: number | undefined;
    let timeout: number | undefined;

    const enable = () => setReady(true);
    window.addEventListener("pointerdown", enable, { once: true });
    window.addEventListener("keydown", enable, { once: true });

    // Si nadie interactúa, se montan cuando la página está ociosa para no
    // competir con la hidratación ni con el LCP.
    const schedule = () => {
      const ric = (
        window as Window & {
          requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
        }
      ).requestIdleCallback;
      if (ric) {
        idle = ric(enable, { timeout: 3000 });
      } else {
        timeout = window.setTimeout(enable, 2500);
      }
    };

    if (document.readyState === "complete") schedule();
    else window.addEventListener("load", schedule, { once: true });

    return () => {
      window.removeEventListener("pointerdown", enable);
      window.removeEventListener("keydown", enable);
      window.removeEventListener("load", schedule);
      if (idle !== undefined) {
        (window as Window & { cancelIdleCallback?: (id: number) => void }).cancelIdleCallback?.(idle);
      }
      if (timeout !== undefined) window.clearTimeout(timeout);
    };
  }, []);

  if (!ready) return null;

  return (
    <>
      <DeferredToaster richColors />
      <WaitlistQuantityDialog />
    </>
  );
}
