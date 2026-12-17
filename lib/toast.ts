"use client";

/**
 * Avisos (toasts) sin arrastrar sonner al primer render.
 *
 * sonner pesa ~12 KB gzip y su <Toaster> no muestra los avisos creados antes
 * de montarse. Por eso aquí se encola lo que se pida hasta que el Toaster
 * diferido esté listo, y entonces se vuelca en orden. La API es la misma que
 * la de sonner para los métodos que usa la app: success, error, info, warning.
 */

export type ToastKind = "success" | "error" | "info" | "warning";
export type ToastOptions = Record<string, unknown>;

type EmitToast = (kind: ToastKind, message: string, options?: ToastOptions) => void;

let emit: EmitToast | null = null;
const pending: Array<{ kind: ToastKind; message: string; options?: ToastOptions }> = [];

/** Lo llama el Toaster diferido cuando ya puede mostrar avisos. */
export function registerToastEmitter(fn: EmitToast): () => void {
  emit = fn;
  while (pending.length > 0) {
    const next = pending.shift()!;
    fn(next.kind, next.message, next.options);
  }
  return () => {
    if (emit === fn) emit = null;
  };
}

function show(kind: ToastKind, message: string, options?: ToastOptions): void {
  if (emit) {
    emit(kind, message, options);
    return;
  }
  pending.push({ kind, message, options });
  // Si nadie monta el Toaster (por ejemplo en una prueba), no crecer sin fin.
  if (pending.length > 20) pending.shift();
}

export const toast = {
  success: (message: string, options?: ToastOptions) => show("success", message, options),
  error: (message: string, options?: ToastOptions) => show("error", message, options),
  info: (message: string, options?: ToastOptions) => show("info", message, options),
  warning: (message: string, options?: ToastOptions) => show("warning", message, options),
};
