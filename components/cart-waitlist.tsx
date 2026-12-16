"use client";

import Link from "next/link";
import { BellRing, BellPlus, CheckCircle2, Loader2, Minus, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ProductImage } from "@/components/product-image";
import { useCurrency } from "@/lib/currency";
import { displayProductCupPrice } from "@/lib/price-margin";
import { useMarginConfig } from "@/lib/use-price-margin";
import { useWaitlistStore } from "@/lib/waitlist-store";
import { MAX_STOCK_ALERT_QUANTITY } from "@/lib/stock-alerts";
import { formatOrderDate } from "@/lib/order-dates";

/**
 * Pestaña «Lista de espera» del carrito: los productos agotados que el
 * cliente marcó, con su imagen, la cantidad que quiere y el precio.
 */
export function CartWaitlist() {
  const items = useWaitlistStore((state) => state.items);
  const loading = useWaitlistStore((state) => state.loading);
  const remove = useWaitlistStore((state) => state.remove);
  const add = useWaitlistStore((state) => state.add);
  const { defaultCurrency, currencies, formatPrice, convertPrice } = useCurrency();
  const cupCurrency = currencies.find((c) => c.code === "CUP");
  const marginCfg = useMarginConfig();
  const currencyDiscount = Number((defaultCurrency as any)?.discountPercent) || 0;

  const formatCup = (cupAmount: number) => {
    if (!cupCurrency || !defaultCurrency) {
      return formatPrice(cupAmount, defaultCurrency || cupCurrency);
    }
    return formatPrice(
      convertPrice(cupAmount, cupCurrency, defaultCurrency),
      defaultCurrency
    );
  };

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
        {items.map((item) => {
          const unitCup = displayProductCupPrice(
            item.price,
            { globalMargin: marginCfg.globalMargin, productMargin: item.priceMargin ?? null },
            defaultCurrency?.code,
            currencyDiscount
          );
          return (
            <li key={item.id} className="group p-4">
              <div className="flex gap-3 sm:gap-4">
                <Link
                  href={`/product/${item.productId}`}
                  className="relative h-20 w-20 shrink-0 overflow-hidden rounded-lg bg-muted sm:h-24 sm:w-24"
                >
                  <ProductImage
                    image={item.image || "/placeholder.svg"}
                    alt={item.productName || "Producto"}
                    width={192}
                    sizes="96px"
                  />
                  {!item.inStock && (
                    <span className="absolute inset-x-0 bottom-0 bg-black/60 py-0.5 text-center text-[10px] font-semibold text-white">
                      Agotado
                    </span>
                  )}
                </Link>

                <div className="flex min-w-0 flex-1 flex-col">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <Link
                        href={`/product/${item.productId}`}
                        className="line-clamp-2 text-sm font-semibold text-foreground transition-colors hover:text-primary sm:text-base"
                      >
                        {item.productName || "Producto"}
                      </Link>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {formatCup(unitCup)}
                        {item.unit ? ` / ${item.unit}` : ""}
                      </p>
                      <p className="mt-0.5 text-[11px] text-muted-foreground">
                        Añadido el {formatOrderDate(item.createdAt)}
                      </p>
                    </div>

                    <button
                      type="button"
                      aria-label={`Quitar ${item.productName} de la lista de espera`}
                      onClick={() => void remove(item.id)}
                      className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="mt-auto flex flex-wrap items-end justify-between gap-3 pt-3">
                    <div className="flex items-center rounded-full border">
                      <button
                        type="button"
                        aria-label="Disminuir cantidad en espera"
                        onClick={() =>
                          void add(
                            { id: item.productId, name: item.productName },
                            item.quantity - 1,
                            "set"
                          )
                        }
                        disabled={item.quantity <= 1}
                        className="flex h-8 w-8 items-center justify-center rounded-l-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="w-9 text-center text-sm font-medium tabular-nums">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        aria-label="Aumentar cantidad en espera"
                        onClick={() =>
                          void add(
                            { id: item.productId, name: item.productName },
                            item.quantity + 1,
                            "set"
                          )
                        }
                        disabled={item.quantity >= MAX_STOCK_ALERT_QUANTITY}
                        className="flex h-8 w-8 items-center justify-center rounded-r-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <div className="text-right">
                      <p className="text-[11px] text-muted-foreground">
                        {item.inStock ? "Total estimado" : "Total cuando vuelva"}
                      </p>
                      <p className="text-base font-semibold tabular-nums sm:text-lg">
                        {formatCup(unitCup * item.quantity)}
                      </p>
                    </div>
                  </div>

                  <div className="mt-2 flex items-center gap-2">
                    {item.inStock ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-medium text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400">
                        <BellRing className="h-3 w-3" /> Ya disponible
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                        Esperando stock
                      </span>
                    )}
                    {item.inStock && (
                      <Button asChild size="sm" className="ml-auto h-8 gap-1">
                        <Link href={`/product/${item.productId}`}>Pedir ahora</Link>
                      </Button>
                    )}
                    {item.status === "notified" && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-medium text-primary">
                        <CheckCircle2 className="h-3 w-3" /> Te avisamos
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
