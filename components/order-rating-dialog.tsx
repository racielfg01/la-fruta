"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Loader2, Star } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import type { Order } from "@/lib/admin-store";
import {
  canRateDelivery,
  deliveryRatingHoursLeft,
} from "@/lib/order-ratings";
import { cn } from "@/lib/utils";

interface OrderRatingDialogProps {
  order: Order | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onRateDelivery: (
    orderId: string,
    stars: number,
    comment: string
  ) => Promise<{ success: boolean; error?: string }>;
}

export function OrderRatingDialog({
  order,
  open,
  onOpenChange,
  onRateDelivery,
}: OrderRatingDialogProps) {
  const [stars, setStars] = useState(0);
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open || !order) return;
    setStars(Number(order.deliveryRating) >= 1 ? Number(order.deliveryRating) : 0);
    setComment(order.deliveryComment || "");
    setError("");
  }, [order?.id, open]);

  if (!order) return null;

  const savedRating = Number(order.deliveryRating) >= 1 ? Number(order.deliveryRating) : 0;
  const available = canRateDelivery(order) || savedRating > 0;

  const submitRating = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (stars === 0 || !comment.trim()) return;
    setBusy(true);
    setError("");
    try {
      const result = await onRateDelivery(order.id, stars, comment.trim());
      if (!result.success) {
        setError(result.error || "No se pudo guardar la valoración");
        return;
      }
      onOpenChange(false);
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "No se pudo guardar la valoración"
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Star className="size-5 text-amber-500" aria-hidden="true" />
            Valorar la orden #{order.id.slice(0, 8)}
          </DialogTitle>
          <DialogDescription>
            Cuéntanos cómo fue la entrega de tu pedido.
          </DialogDescription>
        </DialogHeader>

        {!available ? (
          <p className="py-4 text-sm text-muted-foreground">
            Ya no puedes valorar esta entrega.
          </p>
        ) : (
          <form onSubmit={submitRating} className="space-y-4">
            <p className="text-sm text-muted-foreground">
              {savedRating > 0
                ? "Puedes actualizar tu valoración."
                : `Tienes ${deliveryRatingHoursLeft(order)} h para valorar la entrega.`}
            </p>
            <fieldset className="space-y-1.5">
              <legend className="text-xs font-medium text-muted-foreground">
                Estrellas
              </legend>
              <div className="flex gap-1">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setStars(n)}
                    aria-label={`${n} estrella${n > 1 ? "s" : ""}`}
                    aria-pressed={stars === n}
                    className="flex size-11 items-center justify-center rounded-md border border-transparent transition-colors hover:border-border hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <Star
                      className={cn(
                        "size-5",
                        n <= stars
                          ? "fill-amber-400 text-amber-400"
                          : "text-muted-foreground"
                      )}
                      aria-hidden="true"
                    />
                  </button>
                ))}
              </div>
            </fieldset>
            <div className="space-y-1.5">
              <label
                htmlFor="order-rating-comment"
                className="text-xs font-medium text-muted-foreground"
              >
                Descripción de la entrega
              </label>
              <Textarea
                id="order-rating-comment"
                value={comment}
                onChange={(event) => setComment(event.target.value)}
                maxLength={500}
                rows={3}
                placeholder="Cuéntanos si llegó a tiempo, en buen estado y con todo lo pedido…"
                className="resize-none text-sm"
              />
              <p className="text-xs text-muted-foreground">
                Solo la ve el equipo de MercaToma.
              </p>
            </div>
            {error && (
              <p role="alert" className="text-xs text-destructive">
                {error}
              </p>
            )}
            <Button
              type="submit"
              className="w-full"
              disabled={busy || stars === 0 || !comment.trim()}
            >
              {busy && <Loader2 className="size-4 animate-spin" />}
              {busy ? "Guardando…" : "Enviar valoración"}
            </Button>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
