"use client";

import Link from "next/link";
import { BellRing, BellPlus, CheckCircle2, Loader2, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useWaitlistStore } from "@/lib/waitlist-store";
import { formatOrderDate } from "@/lib/order-dates";

/**
 * Pestaña «Lista de espera» del carrito: los productos agotados que el
 * cliente marcó para que le avisemos cuando vuelvan. Los que ya volvieron
 * se resaltan para que pueda pedirlos en ese momento.
 */
export function CartWaitlist() {
  const items = useWaitlistStore((state) => state.items);
  const loading = useWaitlistStore((state) => state.loading);
  const remove = useWaitlistStore((state) => state.remove);

  if (loading && items.length === 0) {
    return (
      <div className="flex items-center justify-center gap-2 rounded-xl border bg-card py-16 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" /> Cargando tu lista…
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="overflow-hidden rounded-xl border bg-card">
        <div className="flex flex-col items-center px-6 py-14 text-center">
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-muted">
            <BellPlus className="h-7 w-7 text-muted-foreground" />
          </div>
          <h2 className="text-base font-semibold">No tienes productos en espera</h2>
          <p className="mt-1 max-w-sm text-sm text-muted-foreground">
            Cuando un producto esté agotado, toca «Avísame» en su tarjeta y lo
            guardaremos aquí. Te avisaremos en cuanto vuelva a estar disponible.
          </p>
          <Button asChild className="mt-5">
            <Link href="/#products">Ver productos</Link>
          </Button>
        </div>
      </div>
    );
  }

  const available = items.filter((item) => item.inStock).length;

  return (
    <div className="space-y-3">
      <div className="rounded-xl border bg-card px-4 py-3 text-sm">
        <p className="font-medium">
          {items.length} producto{items.length !== 1 && "s"} en espera
        </p>
        <p className="mt-0.5 text-xs text-muted-foreground">
          {available > 0
            ? `${available} ya volvió a estar disponible. Pídelo antes de que se agote.`
            : "Te avisaremos en cuanto vuelvan a estar disponibles."}
        </p>
      </div>

      <ul className="divide-y overflow-hidden rounded-xl border bg-card">
        {items.map((item) => (
          <li key={item.id} className="group flex items-start gap-3 p-4">
            <span
              className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${
                item.inStock
                  ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400"
                  : "bg-muted text-muted-foreground"
              }`}
            >
              {item.inStock ? (
                <BellRing className="h-4 w-4" />
              ) : (
                <BellPlus className="h-4 w-4" />
              )}
            </span>

            <div className="min-w-0 flex-1">
              <Link
                href={`/product/${item.productId}`}
                className="line-clamp-2 text-sm font-semibold transition-colors hover:text-primary"
              >
                {item.productName || "Producto"}
              </Link>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {item.quantity} unidad{item.quantity !== 1 && "es"} · Añadido el{" "}
                {formatOrderDate(item.createdAt)}
              </p>
              {item.inStock ? (
                <span className="mt-2 inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-medium text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400">
                  <CheckCircle2 className="h-3 w-3" /> Ya disponible
                </span>
              ) : (
                <span className="mt-2 inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                  Esperando stock
                </span>
              )}
            </div>

            <div className="flex shrink-0 flex-col items-end gap-2">
              {item.inStock && (
                <Button asChild size="sm" className="h-8 gap-1">
                  <Link href={`/product/${item.productId}`}>Pedir</Link>
                </Button>
              )}
              <button
                type="button"
                aria-label={`Quitar ${item.productName} de la lista de espera`}
                onClick={() => void remove(item.id)}
                className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
