"use client";

import { useEffect } from "react";
import { toast as sonnerToast } from "sonner";

import { Toaster } from "@/components/ui/sonner";
import { registerToastEmitter } from "@/lib/toast";

/**
 * Toaster de sonner cargado fuera del arranque. Vive en su propio módulo para
 * que sonner (~12 KB gzip) no entre en los chunks iniciales de la portada.
 *
 * Se registra como emisor en un useEffect del padre: los efectos de los hijos
 * corren antes, así que cuando se vuelca la cola el <Toaster> ya está suscrito
 * al store de sonner y ningún aviso se pierde.
 */
export function DeferredToaster({ richColors = true }: { richColors?: boolean }) {
  useEffect(
    () =>
      registerToastEmitter((kind, message, options) => {
        (sonnerToast as unknown as Record<string, (m: string, o?: Record<string, unknown>) => void>)[kind](
          message,
          options
        );
      }),
    []
  );

  return <Toaster richColors={richColors} />;
}
