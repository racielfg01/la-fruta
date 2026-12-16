"use client";

import { create } from "zustand";
import { toast } from "sonner";
import { useAuthStore } from "./auth-context";
import {
  addStockAlertAction,
  getMyStockAlertsAction,
  removeStockAlertAction,
} from "@/app/actions/stock-alerts";
import { normalizeStockAlertQuantity, type StockAlertItem } from "./stock-alerts";

interface WaitlistState {
  items: StockAlertItem[];
  loaded: boolean;
  loading: boolean;
  /** Carga la lista del usuario autenticado (una sola vez salvo refresh). */
  load: (options?: { force?: boolean }) => Promise<void>;
  clearLocal: () => void;
  /** Devuelve true si se añadió; false si falta sesión o falló. */
  add: (product: { id: string; name: string }, quantity?: number) => Promise<boolean>;
  remove: (id: string) => Promise<void>;
}

let inFlight: Promise<void> | null = null;

export const useWaitlistStore = create<WaitlistState>()((set, get) => ({
  items: [],
  loaded: false,
  loading: false,

  load: async (options) => {
    const { token, isAuthenticated } = useAuthStore.getState();
    if (!isAuthenticated || !token) {
      set({ items: [], loaded: false, loading: false });
      return;
    }
    if (get().loading || (get().loaded && !options?.force)) return;
    if (inFlight) return inFlight;

    set({ loading: true });
    inFlight = (async () => {
      try {
        const result = await getMyStockAlertsAction(token);
        if (result.ok && result.items) {
          set({ items: result.items, loaded: true });
        }
      } catch {
        // Sin red: se reintenta en la próxima carga.
      } finally {
        set({ loading: false });
        inFlight = null;
      }
    })();
    return inFlight;
  },

  clearLocal: () => set({ items: [], loaded: false, loading: false }),

  add: async (product, quantity = 1) => {
    const { token, isAuthenticated } = useAuthStore.getState();
    if (!isAuthenticated || !token) {
      toast.error("Inicia sesión para avisarte cuando vuelva a estar disponible.");
      return false;
    }

    const qty = normalizeStockAlertQuantity(quantity);
    const existing = get().items.find((item) => item.productId === product.id);
    try {
      const result = await addStockAlertAction(
        { productId: product.id, quantity: qty },
        token
      );
      if (!result.success) {
        toast.error(result.error || "No se pudo guardar en la lista de espera.");
        return false;
      }

      if (existing) {
        const nextQuantity = normalizeStockAlertQuantity(existing.quantity + qty);
        set({
          loaded: true,
          items: get().items.map((item) =>
            item.productId === product.id
              ? { ...item, quantity: nextQuantity, status: "waiting" }
              : item
          ),
        });
        toast.success(
          `${product.name}: ahora esperas ${nextQuantity} unidad(es).`
        );
      } else {
        // La fila real la crea el servidor; se refleja al recargar la lista.
        await get().load({ force: true });
        toast.success(
          `Te avisaremos cuando ${product.name} vuelva a estar disponible.`
        );
      }
      return true;
    } catch {
      toast.error("No se pudo guardar en la lista de espera.");
      return false;
    }
  },

  remove: async (id) => {
    const { token, isAuthenticated } = useAuthStore.getState();
    if (!isAuthenticated || !token) return;
    const previous = get().items;
    set({ items: previous.filter((item) => item.id !== id) });
    const result = await removeStockAlertAction(id, token).catch(() => ({
      success: false,
    }));
    if (!result.success) {
      set({ items: previous });
      toast.error("No se pudo quitar de la lista de espera.");
    } else {
      toast.success("Quitado de la lista de espera.");
    }
  },
}));

/** ¿Este producto está ya en la lista de espera del usuario? */
export function useIsWaiting(productId: string): boolean {
  return useWaitlistStore((state) =>
    state.items.some((item) => item.productId === productId)
  );
}
