"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Header } from "@/components/header";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useCartStore } from "@/lib/store";
import { useAuthStore } from "@/lib/auth-context";
import { useWaitlistStore } from "@/lib/waitlist-store";
import { CartWaitlist } from "@/components/cart-waitlist";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { BellPlus, ShoppingBag as ShoppingBagIcon } from "lucide-react";
import { useCurrency } from "@/lib/currency";
import { useCurrencyStore } from "@/lib/currency-store";
import { displayProductCupPrice, effectiveCupPrice, effectiveMargin } from "@/lib/price-margin";
import { currencySavingForItems } from "@/lib/usd-saving";
import { useMarginConfig } from "@/lib/use-price-margin";
import { useSettingsStore } from "@/lib/settings-store";
import type { CartItem, Product } from "@/lib/store";
import { ProductImage } from "@/components/product-image";
import SavingHint from "@/components/saving-hint";
import { decodeSharedCart, encodeSharedCart } from "@/lib/shared-cart";
import { getPublicProductsByIds, getPublicOffersByIds } from "@/app/actions/public";
import { useRefreshCartPrices } from "@/lib/use-refresh-cart-prices";
import { toast } from "@/lib/toast";
import {
  Minus,
  Plus,
  Trash2,
  ShoppingBag,
  ArrowRight,
  Truck,
  Shield,
  Loader2,
  BadgePercent,
  Share2,
  Copy,
} from "lucide-react";
import Link from "next/link";

export default function CartPage() {
  const { items, updateQuantity, removeItem, replaceItems } = useCartStore();
  const { currencies, defaultCurrency, formatPrice, convertPrice } = useCurrency();
  const setCurrency = useCurrencyStore((s) => s.setCurrency);
  const cupCurrency = currencies.find((c) => c.code === "CUP");
  const marginCfg = useMarginConfig();
  const freeShippingMin = useSettingsStore((s) => s.settings.freeShippingMin) || 0;
  const router = useRouter();
  const [isImportingShared, setIsImportingShared] = useState(false);
  const [activeTab, setActiveTab] = useState<"cart" | "waitlist">("cart");
  const sharedHandledRef = useRef(false);
  const waitlistUserId = useAuthStore((state) =>
    state.isAuthenticated ? state.user?.id ?? null : null
  );
  const loadWaitlist = useWaitlistStore((state) => state.load);
  const waitlistItems = useWaitlistStore((state) => state.items);

  // Si el admin cambió precios, el carrito guardado en el navegador se pone al día.
  useRefreshCartPrices(!isImportingShared);

  // La pestaña de espera necesita sesión: se carga al entrar en ella y al
  // cambiar de usuario; al cerrar sesión se vacía para no mostrar la de otro.
  useEffect(() => {
    if (waitlistUserId) void loadWaitlist();
    else useWaitlistStore.getState().clearLocal();
  }, [waitlistUserId, loadWaitlist]);

  useEffect(() => {
    if (activeTab === "waitlist" && waitlistUserId) {
      void loadWaitlist({ force: true });
    }
  }, [activeTab, waitlistUserId, loadWaitlist]);

  useEffect(() => {
    if (sharedHandledRef.current) return;
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const token = params.get("shared");
    if (!token) return;
    sharedHandledRef.current = true;

    const entries = decodeSharedCart(token);
    if (!entries || entries.length === 0) {
      toast.error("El enlace del carrito no es válido.");
      router.replace("/cart");
      return;
    }

    setIsImportingShared(true);
    (async () => {
      try {
        const productIds = entries.filter((e) => !e.o).map((e) => e.p);
        const offerIds = entries.filter((e) => e.o).map((e) => e.o as string);
        const [products, offers] = await Promise.all([
          getPublicProductsByIds(productIds),
          getPublicOffersByIds(offerIds),
        ]);
        const productMap = new Map(products.map((p) => [p.id, p]));
        const offerMap = new Map(offers.map((o) => [o.id, o]));

        const next: CartItem[] = [];
        let skipped = 0;
        for (const entry of entries) {
          if (entry.o) {
            const offer = offerMap.get(entry.o);
            if (!offer) { skipped++; continue; }
            const synthetic: Product = {
              id: `offer_${offer.id}`,
              name: offer.name,
              description: offer.description,
              price: offer.price,
              unit: "c/u",
              image: offer.image,
              category: "Ofertas",
              origin: "",
              stock: 0,
              inStock: true,
              visible: true,
            };
            next.push({
              product: synthetic,
              quantity: Math.max(1, Math.min(99, entry.q)),
              offer: {
                id: offer.id,
                type: offer.type,
                productId: offer.productId,
                endDate: offer.endDate,
                price: offer.price,
                usdOnly: offer.usdOnly,
              },
            });
            continue;
          }

          const p = productMap.get(entry.p);
          if (!p || !p.visible || !p.inStock || (Number(p.stock) || 0) <= 0) { skipped++; continue; }
          const qty = Math.max(1, Math.min(Number(p.stock) || 1, Math.floor(entry.q)));
          next.push({
            product: {
              id: p.id,
              name: p.name,
              description: p.description,
              price: p.price,
              unit: p.unit,
              image: p.image,
              category: p.category,
              origin: p.origin,
              stock: p.stock,
              inStock: p.inStock,
              visible: p.visible,
              priceMargin: p.priceMargin ?? null,
            },
            quantity: qty,
          });
        }

        if (next.length === 0) {
          toast.error("El carrito compartido no tiene productos disponibles.");
        } else {
          replaceItems(next);
          sessionStorage.setItem('sharedCartToken', token);
          if (skipped > 0) {
            toast.success("Carrito compartido cargado. Algunos productos ya no estaban disponibles.");
          } else {
            toast.success("Carrito compartido cargado.");
          }
        }
      } catch {
        toast.error("No se pudo cargar el carrito compartido.");
      } finally {
        setIsImportingShared(false);
        router.replace("/cart");
      }
    })();
  }, [replaceItems, router]);

  // Precio CUP por unidad: las líneas de oferta ya traen el precio FINAL
  // (sin margen); al resto se le aplica el margen solo si el display es CUP.
  const currencyDiscount = Number((defaultCurrency as any)?.discountPercent) || 0;
  const itemUnitCup = (it: CartItem) =>
    it.offer
      ? it.product.price
      : displayProductCupPrice(
          it.product.price,
          { globalMargin: marginCfg.globalMargin, productMargin: it.product.priceMargin ?? null },
          defaultCurrency?.code,
          currencyDiscount
        );

  // Helper único de conversión (product.price está en CUP)
  const formatCup = (cupAmount: number) => {
    if (!cupCurrency || !defaultCurrency) {
      return formatPrice(cupAmount, defaultCurrency || cupCurrency);
    }
    const converted = convertPrice(cupAmount, cupCurrency, defaultCurrency);
    return formatPrice(converted, defaultCurrency);
  };

  const subtotal = items.reduce(
    (sum, it) => sum + itemUnitCup(it) * it.quantity,
    0
  );
  // El umbral de envío gratis está configurado en CUP: comparar en CUP real
  // (precio CUP con margen, sin descuento por moneda).
  const subtotalCupForShipping = items.reduce(
    (sum, it) =>
      sum +
      (it.offer
        ? it.product.price
        : effectiveCupPrice(it.product.price, {
            globalMargin: marginCfg.globalMargin,
            productMargin: it.product.priceMargin ?? null,
          })) *
        it.quantity,
    0
  );
  const isFreeShipping = freeShippingMin > 0 && subtotalCupForShipping >= freeShippingMin;
  const isCupDisplay = defaultCurrency?.code === "CUP";

  // Ahorro por pagar en otra moneda según el descuento configurado.
  // Las líneas de oferta no llevan margen: su precio ya es final.
  const usdCurrency = currencies.find((c) => c.code === "USD");
  const cupDiscount = Number((currencies.find((c) => c.code === "CUP") as any)?.discountPercent) || 0;
  const usdDiscount = Number((usdCurrency as any)?.discountPercent) || 0;
  const saving = currencySavingForItems(
    items.map((it) => ({
      basePriceCup: it.product.price,
      quantity: it.quantity,
      marginPct: it.offer
        ? 0
        : effectiveMargin({
            globalMargin: marginCfg.globalMargin,
            productMargin: it.product.priceMargin ?? null,
          }),
    })),
    { fromDiscountPercent: cupDiscount, toDiscountPercent: usdDiscount }
  );
  // Total en USD real (con descuento USD aplicado), convertido por tasa.
  const usdTotal =
    cupCurrency && usdCurrency
      ? convertPrice(saving.totalWithoutMarginCup, cupCurrency, usdCurrency)
      : 0;

  const handleShareCart = async () => {
    if (items.length === 0) return;
    const entries = items.map((it) =>
      it.offer
        ? { p: it.offer.productId || `offer_${it.offer.id}`, q: it.quantity, o: it.offer.id }
        : { p: it.product.id, q: it.quantity }
    );
    const token = encodeSharedCart(entries);
    const url = `${window.location.origin}/cart?shared=${token}`;
    const shareData = {
      title: "Mi carrito en MercaToma",
      text: "Mira mi carrito en MercaToma",
      url,
    };
    if (navigator.share) {
      try {
        await navigator.share(shareData);
        return;
      } catch {
        // El usuario canceló o no se pudo compartir: usar copia como respaldo.
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      toast.success("Enlace del carrito copiado.");
    } catch {
      window.prompt("Copia este enlace para compartir tu carrito:", url);
    }
  };

  // -------------------------------
  // Cargando carrito compartido / vacío
  // -------------------------------
  if (isImportingShared) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <main className="container mx-auto max-w-md px-4 py-16">
          <div className="flex flex-col items-center text-center">
            <Loader2 className="mb-4 h-8 w-8 animate-spin text-primary" />
            <h1 className="mb-2 text-xl font-semibold">Cargando carrito compartido...</h1>
            <p className="text-sm text-muted-foreground">Estamos preparando los productos.</p>
          </div>
        </main>
      </div>
    );
  }

  if (items.length === 0 && waitlistItems.length === 0) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <main className="container mx-auto max-w-md px-4 py-16">
          <div className="flex flex-col items-center text-center">
            <div className="mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-muted">
              <ShoppingBag className="h-8 w-8 text-muted-foreground" />
            </div>
            <h1 className="mb-2 text-xl font-semibold sm:text-2xl">
              Tu carrito está vacío
            </h1>
            <p className="mb-6 text-sm text-muted-foreground">
              Aún no has agregado productos. Explora nuestra selección de frutas
              frescas.
            </p>
            <Button asChild>
              <Link href="/#products">
                Explorar productos <ArrowRight className="ml-2 h-4 w-4" />
              </Link>
            </Button>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <Header />

      <main className="container mx-auto max-w-6xl px-4 pb-28 pt-6 sm:pt-8 lg:pb-12">
        {/* Título */}
        <div className="mb-6 sm:mb-8">
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Mi carrito
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {items.length > 0
              ? `${items.length} ${items.length === 1 ? "producto" : "productos"} en tu pedido`
              : "Nada en el carrito todavía"}
          </p>
        </div>

        <Tabs
          value={activeTab}
          onValueChange={(value) =>
            setActiveTab(value === "waitlist" ? "waitlist" : "cart")
          }
          className="gap-6"
        >
          <TabsList className="w-full sm:w-auto">
            <TabsTrigger value="cart" className="gap-1.5">
              <ShoppingBagIcon className="h-4 w-4" />
              Carrito
              {items.length > 0 && (
                <span className="rounded-full bg-primary/10 px-1.5 text-[10px] font-semibold text-primary tabular-nums">
                  {items.length}
                </span>
              )}
            </TabsTrigger>
            <TabsTrigger value="waitlist" className="gap-1.5">
              <BellPlus className="h-4 w-4" />
              Lista de espera
              {waitlistItems.length > 0 && (
                <span className="rounded-full bg-primary/10 px-1.5 text-[10px] font-semibold text-primary tabular-nums">
                  {waitlistItems.length}
                </span>
              )}
            </TabsTrigger>
          </TabsList>

          <TabsContent value="waitlist">
            <CartWaitlist />
          </TabsContent>

          <TabsContent value="cart">
        {items.length === 0 ? (
          <div className="overflow-hidden rounded-xl border bg-card">
            <div className="flex flex-col items-center px-6 py-14 text-center">
              <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-muted">
                <ShoppingBag className="h-7 w-7 text-muted-foreground" />
              </div>
              <h2 className="text-base font-semibold">Tu carrito está vacío</h2>
              <p className="mt-1 max-w-sm text-sm text-muted-foreground">
                Aún no has agregado productos. Explora nuestra selección de
                frutas frescas.
              </p>
              <Button asChild className="mt-5">
                <Link href="/#products">
                  Explorar productos <ArrowRight className="ml-2 h-4 w-4" />
                </Link>
              </Button>
            </div>
          </div>
        ) : (
        <div className="grid gap-6 lg:grid-cols-[1fr_360px] lg:gap-8">
          {/* Columna izquierda — productos */}
          <section className="overflow-hidden rounded-xl border bg-card">
            <ul className="divide-y">
              {items.map((item) => {
                const lineTotal = itemUnitCup(item) * item.quantity;
                // Las líneas de oferta no tienen ficha propia: la rebaja lleva
                // al producto real y el combo vuelve al listado.
                const detailHref = item.offer
                  ? item.offer.productId
                    ? `/product/${item.offer.productId}`
                    : "/#products"
                  : `/product/${item.product.id}`;
                return (
                  <li key={item.product.id} className="group p-4 sm:p-5">
                    <div className="flex gap-4">
                      {/* Imagen */}
                      <Link
                        href={detailHref}
                        className="relative h-20 w-20 shrink-0 overflow-hidden rounded-lg bg-muted sm:h-24 sm:w-24"
                      >
                        <ProductImage
                          image={item.product.image}
                          alt={item.product.name}
                          width={192}
                          sizes="96px"
                        />
                      </Link>

                      {/* Detalles */}
                      <div className="flex min-w-0 flex-1 flex-col">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <Link
                              href={detailHref}
                              className="line-clamp-2 text-sm font-semibold text-foreground transition-colors hover:text-primary sm:text-base"
                            >
                              {item.product.name}
                            </Link>
                            {item.offer ? (
                              <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-medium text-primary">
                                <BadgePercent className="h-3 w-3" />
                                Oferta
                              </span>
                            ) : (
                              item.product.origin && (
                                <p className="mt-0.5 text-xs text-muted-foreground">
                                  {item.product.origin}
                                </p>
                              )
                            )}
                          </div>

                          {/* Delete — discreto, aparece al hover en desktop */}
                          <button
                            type="button"
                            aria-label={`Eliminar ${item.product.name}`}
                            onClick={() => removeItem(item.product.id)}
                            className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>

                        <p className="mt-1 text-xs text-muted-foreground">
                          {formatCup(itemUnitCup(item))} / {item.product.unit}
                        </p>

                        {/* Cantidad + total */}
                        <div className="mt-auto flex items-end justify-between gap-3 pt-3">
                          <div className="flex items-center rounded-full border">
                            <button
                              type="button"
                              aria-label="Disminuir cantidad"
                              onClick={() =>
                                updateQuantity(
                                  item.product.id,
                                  Math.max(1, item.quantity - 1),
                                )
                              }
                              disabled={item.quantity <= 1}
                              className="flex h-8 w-8 items-center justify-center rounded-l-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40"
                            >
                              <Minus className="h-3.5 w-3.5" />
                            </button>
                            <span className="w-8 text-center text-sm font-medium tabular-nums">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              aria-label="Aumentar cantidad"
                              onClick={() =>
                                updateQuantity(item.product.id, item.quantity + 1)
                              }
                              className="flex h-8 w-8 items-center justify-center rounded-r-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                            >
                              <Plus className="h-3.5 w-3.5" />
                            </button>
                          </div>

                          <p className="text-base font-semibold text-foreground sm:text-lg">
                            {formatCup(lineTotal)}
                          </p>
                        </div>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>

          {/* Columna derecha — resumen sticky */}
          <aside className="lg:sticky lg:top-20 lg:h-fit">
            <div className="overflow-hidden rounded-xl border bg-card">
              <div className="border-b px-5 py-3.5">
                <h2 className="text-sm font-semibold">Resumen del pedido</h2>
              </div>

              <div className="space-y-3 px-5 py-4">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Subtotal</span>
                  <span className="font-medium">{formatCup(subtotal)}</span>
                </div>

                <div className="flex items-start justify-between gap-3 text-sm">
                  <span className="flex items-center gap-1.5 text-muted-foreground">
                    <Truck className="h-3.5 w-3.5" /> Envío
                  </span>
                  {isFreeShipping ? (
                    <span className="text-right text-sm font-semibold text-emerald-600">
                      Gratis
                    </span>
                  ) : (
                    <span className="text-right text-xs text-muted-foreground">
                      Según zona, en el checkout
                    </span>
                  )}
                </div>
                {freeShippingMin > 0 && !isFreeShipping && (
                  <p className="text-sm text-muted-foreground">
                    Envío gratis a partir de{" "}
                    <span className="font-semibold">
                      {formatCup(freeShippingMin)}
                    </span>
                  </p>
                )}
                {freeShippingMin > 0 && isFreeShipping && (
                  <p className="text-sm font-semibold text-emerald-600">
                    ¡Tienes envío gratis!
                  </p>
                )}
              </div>

              <div className="border-t px-5 py-4">
                <div className="flex items-baseline justify-between">
                  <span className="text-sm font-semibold">Total</span>
                  <span className="text-xl font-bold text-primary">
                    {formatCup(subtotal)}
                  </span>
                </div>
                {!isCupDisplay && cupCurrency && (
                  <div className="mt-1 flex justify-between text-xs text-muted-foreground">
                    <span>En {cupCurrency.code} serían</span>
                    <span className="flex items-center gap-1.5">
                      {saving.savingCup > 0 && (
                        <span className="line-through">
                          {cupCurrency.symbol}
                          {saving.totalWithMarginCup.toFixed(2)}
                        </span>
                      )}
                      <span className={saving.savingCup > 0 ? "font-semibold text-foreground" : ""}>
                        {cupCurrency.symbol}
                        {(saving.savingCup > 0 ? saving.totalWithoutMarginCup : saving.totalWithMarginCup).toFixed(2)}
                      </span>
                    </span>
                  </div>
                )}
                {isCupDisplay && saving.savingCup > 0 && usdCurrency && (
                  <SavingHint
                    className="mt-2"
                    currencyCode="USD"
                    currencySymbol={usdCurrency.symbol}
                    amount={usdTotal}
                    savingCup={saving.savingCup}
                    savingPct={saving.savingPct}
                    actionLabel="Ver en USD"
                    onAction={() => setCurrency(usdCurrency.id)}
                  />
                )}

                <button
                  type="button"
                  onClick={handleShareCart}
                  className="mt-3 flex w-full items-center justify-center gap-2 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground hover:underline lg:hidden"
                >
                  <Share2 className="h-3.5 w-3.5" />
                  Compartir carrito
                </button>
              </div>

              <div className="hidden border-t px-5 py-4 lg:block">
                <Button
                  asChild
                  size="lg"
                  className="min-h-[44px] w-full gap-2"
                >
                  <Link href="/checkout">
                    Proceder al pago <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>

                <Button
                  type="button"
                  variant="outline"
                  className="mt-2 min-h-[44px] w-full gap-2"
                  onClick={handleShareCart}
                >
                  <Share2 className="h-4 w-4" />
                  Compartir carrito
                </Button>

                <Link
                  href="/#products"
                  className="mt-3 block text-center text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
                >
                  Seguir comprando
                </Link>

                <div className="mt-4 flex items-center justify-center gap-4 text-[10px] text-muted-foreground">
                  <span className="flex items-center gap-1">
                    <Shield className="h-3 w-3" /> Pago seguro
                  </span>
                  <span className="flex items-center gap-1">
                    <Truck className="h-3 w-3" /> Envío garantizado
                  </span>
                </div>
              </div>
            </div>
          </aside>
        </div>
        )}
          </TabsContent>
        </Tabs>
      </main>

      {/* Barra inferior fija en móvil */}
      {activeTab === "cart" && items.length > 0 && (
      <div className="fixed inset-x-0 bottom-0 z-40 border-t bg-background/95 backdrop-blur lg:hidden">
        <div className="container mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
          <div className="min-w-0">
            <p className="text-xs text-muted-foreground">Total</p>
            <p className="truncate text-lg font-bold text-primary">
              {formatCup(subtotal)}
            </p>
          </div>
          <Button asChild size="lg" className="min-h-[44px] shrink-0 gap-2">
            <Link href="/checkout">
              Proceder al pago <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
        </div>
      </div>
      )}
    </div>
  );
}