"use client";

import { useState } from "react";
import { BellPlus, Loader2, Minus, Plus } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ProductImage } from "@/components/product-image";
import { useCurrency } from "@/lib/currency";
import { displayProductCupPrice } from "@/lib/price-margin";
import { useMarginConfig } from "@/lib/use-price-margin";
import { MAX_STOCK_ALERT_QUANTITY } from "@/lib/stock-alerts";
import { useWaitlistStore, type WaitlistProduct } from "@/lib/waitlist-store";

const clampQuantity = (value: number) =>
  Math.max(1, Math.min(MAX_STOCK_ALERT_QUANTITY, Math.floor(Number(value) || 1)));

function DraftForm({ product }: { product: WaitlistProduct }) {
  const draftQuantity = useWaitlistStore((state) => state.draft?.quantity ?? 1);
  const setDraftQuantity = useWaitlistStore((state) => state.setDraftQuantity);
  const confirmDraft = useWaitlistStore((state) => state.confirmDraft);
  const cancelDraft = useWaitlistStore((state) => state.cancelDraft);
  const [saving, setSaving] = useState(false);

  const { defaultCurrency, currencies, formatPrice, convertPrice } = useCurrency();
  const cupCurrency = currencies.find((c) => c.code === "CUP");
  const marginCfg = useMarginConfig(product);
  const currencyDiscount = Number((defaultCurrency as any)?.discountPercent) || 0;

  const unitCup = displayProductCupPrice(
    product.price,
    marginCfg,
    defaultCurrency?.code,
    currencyDiscount
  );
  const unitPrice =
    cupCurrency && defaultCurrency
      ? formatPrice(convertPrice(unitCup, cupCurrency, defaultCurrency), defaultCurrency)
      : formatPrice(unitCup, defaultCurrency);
  const totalPrice =
    cupCurrency && defaultCurrency
      ? formatPrice(
          convertPrice(unitCup * draftQuantity, cupCurrency, defaultCurrency),
          defaultCurrency
        )
      : formatPrice(unitCup * draftQuantity, defaultCurrency);

  const handleConfirm = async () => {
    setSaving(true);
    try {
      await confirmDraft();
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <div className="flex items-start gap-3 rounded-lg border bg-muted/30 p-3">
        <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-md bg-muted">
          <ProductImage
            image={product.image || "/placeholder.svg"}
            alt={product.name}
            width={192}
            sizes="64px"
          />
        </div>
        <div className="min-w-0 flex-1">
          <p className="line-clamp-2 text-sm font-semibold">{product.name}</p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {unitPrice}
            {product.unit ? ` / ${product.unit}` : ""}
          </p>
        </div>
      </div>

      <div className="space-y-2">
        <p className="text-xs text-muted-foreground">
          ¿Cuántas unidades quieres cuando vuelva a estar disponible?
        </p>
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="h-9 w-9"
              onClick={() => setDraftQuantity(clampQuantity(draftQuantity - 1))}
              disabled={draftQuantity <= 1 || saving}
              aria-label="Disminuir cantidad"
            >
              <Minus className="h-4 w-4" />
            </Button>
            <span
              className="w-10 text-center text-base font-medium tabular-nums"
              aria-live="polite"
            >
              {draftQuantity}
            </span>
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="h-9 w-9"
              onClick={() => setDraftQuantity(clampQuantity(draftQuantity + 1))}
              disabled={draftQuantity >= MAX_STOCK_ALERT_QUANTITY || saving}
              aria-label="Aumentar cantidad"
            >
              <Plus className="h-4 w-4" />
            </Button>
          </div>
          <div className="text-right">
            <p className="text-[11px] text-muted-foreground">Total estimado</p>
            <p className="text-base font-bold text-foreground tabular-nums">
              {totalPrice}
            </p>
          </div>
        </div>
      </div>

      <DialogFooter className="gap-2 sm:gap-2">
        <Button
          type="button"
          variant="outline"
          onClick={cancelDraft}
          disabled={saving}
        >
          Cancelar
        </Button>
        <Button
          type="button"
          onClick={() => void handleConfirm()}
          disabled={saving}
          className="gap-2"
        >
          {saving ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <BellPlus className="h-4 w-4" />
          )}
          Avisarme ({draftQuantity})
        </Button>
      </DialogFooter>
    </>
  );
}

/**
 * Diálogo para elegir la cantidad antes de apuntar un producto agotado a la
 * lista de espera. Muestra la imagen, el nombre y el precio del producto.
 */
export function WaitlistQuantityDialog() {
  const draft = useWaitlistStore((state) => state.draft);
  const cancelDraft = useWaitlistStore((state) => state.cancelDraft);

  return (
    <Dialog
      open={!!draft}
      onOpenChange={(open) => {
        if (!open) cancelDraft();
      }}
    >
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Avísame cuando vuelva</DialogTitle>
          <DialogDescription>
            Este producto está agotado. Déjanos la cantidad que quieres y te
            avisaremos en cuanto vuelva a estar disponible.
          </DialogDescription>
        </DialogHeader>
        {draft && <DraftForm key={draft.product.id} product={draft.product} />}
      </DialogContent>
    </Dialog>
  );
}
