"use client";

import Image from "next/image";
import { memo, useEffect, useState } from "react";
import { BadgePercent, Check, Plus, Timer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { useCartStore } from "@/lib/store";
import { useCurrency } from "@/lib/currency";
import { countdownParts, isOfferActive, type PublicOffer } from "@/lib/offers";
import { convertOfferPrice, offerCurrencyCode } from "@/lib/offer-currency";
import { cn } from "@/lib/utils";

function useNow(tickMs: number | null) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    if (tickMs === null) return;
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), tickMs);
    return () => clearInterval(id);
  }, [tickMs]);
  return now;
}

/**
 * Contador descendente hasta el vencimiento. Se actualiza por sí mismo cada
 * segundo para no forzar re-render de la tarjeta completa.
 */
export function OfferCountdown({ endDate }: { endDate: string }) {
  const now = useNow(1000);
  const parts = now !== null ? countdownParts(endDate, now) : null;

  return (
    <div className="flex items-center gap-1" aria-label="Tiempo restante">
      <Timer className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
      {parts === null ? (
        <span className="text-xs text-muted-foreground">
          {now === null ? "…" : "Sin límite"}
        </span>
      ) : (
        (
          [
            [parts.days, "días"],
            [parts.hours, "hrs"],
            [parts.minutes, "min"],
            [parts.seconds, "seg"],
          ] as const
        ).map(([v, l]) => (
          <div
            key={l}
            className="flex flex-col items-center rounded-md bg-muted px-1.5 py-0.5"
          >
            <span className="text-xs font-bold tabular-nums leading-none">
              {String(v).padStart(2, "0")}
            </span>
            <span className="text-[9px] leading-none text-muted-foreground">
              {l}
            </span>
          </div>
        ))
      )}
    </div>
  );
}

/**
 * Tarjeta de oferta, compartida por el carrusel de la portada y el listado de
 * `/ofertas`.
 *
 * Memoizada: el contador vive en OfferCountdown y el estado de expiración solo
 * provoca re-render cuando cambia, evitando ticks por segundo en toda la grilla.
 */
export const OfferCard = memo(function OfferCard({
  offer,
  variant = "carousel",
}: {
  offer: PublicOffer;
  /** @deprecated El contador y la expiración se manejan internamente. */
  now?: number | null;
  variant?: "carousel" | "list";
}) {
  const addOfferItem = useCartStore((state) => state.addOfferItem);
  const cartItems = useCartStore((state) => state.items);
  const { currencies, defaultCurrency, formatPrice } = useCurrency();

  const sourceCode = offerCurrencyCode(offer);
  const formatOfferPrice = (price: number) => {
    // Si la oferta es solo USD, se muestra en USD aunque la moneda global difiera.
    const targetCurrency = offer.usdOnly
      ? currencies.find((c) => String(c.code).toUpperCase() === "USD") ??
        currencies.find((c) => String(c.code).toUpperCase() === "CUP")
      : defaultCurrency;
    const targetCode = targetCurrency?.code ?? sourceCode;
    if (!targetCurrency || currencies.length === 0) {
      return `${price.toFixed(2)} ${sourceCode}`;
    }
    const converted = convertOfferPrice(
      price,
      currencies,
      sourceCode,
      targetCode
    );
    return formatPrice(converted, targetCurrency);
  };

  const inCart = cartItems.some((item) => item.offer?.id === offer.id);
  const [expired, setExpired] = useState(
    () =>
      !isOfferActive(
        { active: offer.active, end_date: offer.endDate },
        Date.now()
      )
  );
  useEffect(() => {
    const check = () => {
      const next = !isOfferActive(
        { active: offer.active, end_date: offer.endDate },
        Date.now()
      );
      setExpired((prev) => (prev === next ? prev : next));
    };
    check();
    const id = setInterval(check, 1000);
    return () => clearInterval(id);
  }, [offer.active, offer.endDate]);
  const isList = variant === "list";

  const image = offer.image ? (
    <Image
      src={offer.image}
      alt={offer.name}
      fill
      className="object-contain p-1 transition-transform duration-500 group-hover:scale-[1.03]"
      sizes={
        isList
          ? "(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
          : "(max-width: 640px) 85vw, (max-width: 1024px) 50vw, 33vw"
      }
    />
  ) : (
    <div className="flex h-full items-center justify-center">
      <BadgePercent className="h-10 w-10 text-muted-foreground" />
    </div>
  );

  return (
    <div className="flex h-full flex-col overflow-hidden rounded-xl border bg-card">
      <div
        className={cn(
          "relative overflow-hidden bg-muted",
          isList
            ? "aspect-[4/5] sm:aspect-[16/9]"
            : "aspect-[4/3] sm:aspect-[21/9]"
        )}
      >
        <Dialog>
          <DialogTrigger asChild>
            <button
              type="button"
              aria-label={`Ver detalles de ${offer.name}`}
              className="group absolute inset-0 block h-full w-full cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
            >
              {image}
            </button>
          </DialogTrigger>

          <DialogContent>
            <DialogHeader>
              <div className="relative aspect-[16/9] overflow-hidden rounded-lg bg-muted">
                {offer.image ? (
                  <Image
                    src={offer.image}
                    alt={offer.name}
                    fill
                    className="object-contain p-1"
                    sizes="(max-width: 640px) calc(100vw - 3rem), 32rem"
                  />
                ) : (
                  <div className="flex h-full items-center justify-center">
                    <BadgePercent className="h-10 w-10 text-muted-foreground" />
                  </div>
                )}
                <div className="absolute left-2.5 top-2.5">
                  <Badge variant={offer.type === "combo" ? "default" : "secondary"}>
                    {offer.type === "combo" ? "Combo" : "Rebaja"}
                  </Badge>
                </div>
              </div>
              <DialogTitle className="mt-1 text-lg">{offer.name}</DialogTitle>
            </DialogHeader>

            <DialogDescription className="whitespace-pre-line">
              {offer.description}
            </DialogDescription>

            <div className="flex items-end justify-between gap-3">
              <span className="text-2xl font-bold text-primary">
                {formatOfferPrice(offer.price)}
              </span>
              <OfferCountdown endDate={offer.endDate} />
            </div>

            <Button
              className="w-full gap-2"
              disabled={expired}
              onClick={() => addOfferItem(offer)}
            >
              {inCart ? (
                <>
                  <Check className="h-4 w-4" /> Agregado
                </>
              ) : (
                <>
                  <Plus className="h-4 w-4" /> Agregar
                </>
              )}
            </Button>
          </DialogContent>
        </Dialog>

        <div className="pointer-events-none absolute left-2.5 top-2.5">
          <Badge variant={offer.type === "combo" ? "default" : "secondary"}>
            {offer.type === "combo" ? "Combo" : "Rebaja"}
          </Badge>
        </div>
      </div>

      <div className="flex flex-1 flex-col gap-2 p-4">
        <h3
          className={cn(
            "font-semibold text-foreground",
            isList ? "text-base" : "line-clamp-2 text-sm"
          )}
        >
          {offer.name}
        </h3>
        <p className="line-clamp-2 whitespace-pre-line text-xs text-muted-foreground">
          {offer.description}
        </p>

        <div className="mt-auto space-y-3 pt-2">
          <div className="flex items-end justify-between gap-2">
            <span className="text-lg font-bold text-primary">
              {formatOfferPrice(offer.price)}
            </span>
            <OfferCountdown endDate={offer.endDate} />
          </div>

          <Button
            className="w-full gap-2"
            disabled={expired}
            onClick={() => addOfferItem(offer)}
          >
            {inCart ? (
              <>
                <Check className="h-4 w-4" /> Agregado
              </>
            ) : (
              <>
                <Plus className="h-4 w-4" /> Agregar
              </>
            )}
          </Button>
        </div>
      </div>
    </div>
  );
});
