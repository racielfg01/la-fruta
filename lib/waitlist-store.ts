"use client";

import { create } from "zustand";
import { useAuthStore } from "./auth-context";
import {
  addStockAlertAction,
  getMyStockAlertsAction,
  removeStockAlertAction,
} from "@/app/actions/stock-alerts";
import { normalizeStockAlertQuantity, type StockAlertItem } from "./stock-alerts";
import { toast } from "./toast";

/** Aviso al cliente sin cargar sonner en este módulo (ver lib/toast). */
function notify(kind: "success" | "error", message: string): void {
  toast[kind](message);
}

/** Producto para el que se está eligiendo cantidad antes de apuntarlo. */
export interface WaitlistProduct {
  id: string;
  name: string;
  image?: string;
  unit?: string;
  price: number;
  priceMargin?: number | null;
}

export interface WaitlistDraft {
  product: WaitlistProduct;
  quantity: number;
}

interface WaitlistState {
  items: StockAlertItem[];
  loaded: boolean;
  loading: boolean;
  /** Borrador abierto en el diálogo de cantidad (null = cerrado). */
  draft: WaitlistDraft | null;
  /** Carga la lista del usuario autenticado (una sola vez salvo refresh). */
  load: (options?: { force?: boolean }) => Promise<void>;
  clearLocal: () => void;
  /**
   * Devuelve true si se apuntó; false si falta sesión o falló.
   * `mode` "set" fija la cantidad exacta; "add" (por defecto) la suma.
   */
  add: (
    product: { id: string; name: string },
    quantity?: number,
    mode?: "add" | "set"
  ) => Promise<boolean>;
  remove: (id: string) => Promise<void>;
  /** Abre el diálogo de cantidad para un producto agotado. */
  requestAdd: (product: WaitlistProduct) => void;
  setDraftQuantity: (quantity: number) => void;
  cancelDraft: () => void;
  /** Confirma el borrador y lo apunta con la cantidad elegida. */
  confirmDraft: () => Promise<boolean>;
}

let inFlight: Promise<void> | null = null;

export const useWaitlistStore = create<WaitlistState>()((set, get) => ({
  items: [],
  loaded: false,
  loading: false,
  draft: null,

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

  clearLocal: () => set({ items: [], loaded: false, loading: false, draft: null }),

  requestAdd: (product) =>
    set({
      draft: {
        product: {
          id: product.id,
          name: product.name,
          image: product.image,
          unit: product.unit,
          price: Number(product.price) || 0,
          priceMargin: product.priceMargin ?? null,
        },
        quantity: Math.max(
          1,
          get().items.find((item) => item.productId === product.id)?.quantity || 1
        ),
      },
    }),

  setDraftQuantity: (quantity) =>
    set((state) =>
      state.draft
        ? { draft: { ...state.draft, quantity: normalizeStockAlertQuantity(quantity) } }
        : state
    ),

  cancelDraft: () => set({ draft: null }),

  confirmDraft: async () => {
    const draft = get().draft;
    if (!draft) return false;
    const ok = await get().add(draft.product, draft.quantity, "set");
    if (ok) set({ draft: null });
    return ok;
  },

  add: async (product, quantity = 1, mode: "add" | "set" = "add") => {
    const { token, isAuthenticated } = useAuthStore.getState();
    if (!isAuthenticated || !token) {
      notify("error", "Inicia sesión para avisarte cuando vuelva a estar disponible.");
      return false;
    }

    const qty = normalizeStockAlertQuantity(quantity);
    const existing = get().items.find((item) => item.productId === product.id);
    try {
      const result = await addStockAlertAction(
        { productId: product.id, quantity: qty, mode },
        token
      );
      if (!result.success) {
        notify("error", result.error || "No se pudo guardar en la lista de espera.");
        return false;
      }

      if (existing) {
        const nextQuantity =
          mode === "set"
            ? qty
            : normalizeStockAlertQuantity(existing.quantity + qty);
        set({
          loaded: true,
          items: get().items.map((item) =>
            item.productId === product.id
              ? { ...item, quantity: nextQuantity, status: "waiting" }
              : item
          ),
        });
        notify(
          "success",
          `${product.name}: ahora esperas ${nextQuantity} unidad(es).`
        );
      } else {
        // La fila real la crea el servidor; se refleja al recargar la lista.
        await get().load({ force: true });
        notify(
          "success",
          `Te avisaremos cuando ${product.name} vuelva a estar disponible.`
        );
      }
      return true;
    } catch {
      notify("error", "No se pudo guardar en la lista de espera.");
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
      notify("error", "No se pudo quitar de la lista de espera.");
    } else {
      notify("success", "Quitado de la lista de espera.");
    }
  },
}));

/** ¿Este producto está ya en la lista de espera del usuario? */
export function useIsWaiting(productId: string): boolean {
  return useWaitlistStore((state) =>
    state.items.some((item) => item.productId === productId)
  );
}
