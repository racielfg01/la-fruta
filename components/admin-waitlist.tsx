"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  BellRing,
  CheckCircle2,
  Loader2,
  Mail,
  RefreshCw,
  Search,
  User as UserIcon,
} from "lucide-react";
import { toast } from "@/lib/toast";

import { Button } from "@/components/ui/button";
import { ProductImage } from "@/components/product-image";
import { useCurrency } from "@/lib/currency";
import { displayProductCupPrice } from "@/lib/price-margin";
import { useMarginConfig } from "@/lib/use-price-margin";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  getAdminStockAlertsAction,
  setStockAlertNotifiedAction,
} from "@/app/actions/stock-alerts";
import { useAuthStore } from "@/lib/auth-context";
import { formatOrderDate } from "@/lib/order-dates";
import type { StockAlertGroup } from "@/lib/stock-alerts";
import { cn } from "@/lib/utils";

/**
 * Pestaña «En espera» de Órdenes: qué productos agotados pidió cada cliente
 * para que le avisemos. Los que ya volvieron a tener stock salen primero.
 */
export function AdminWaitlist() {
  const token = useAuthStore((s) => s.token);
  const { defaultCurrency, currencies, formatPrice, convertPrice } = useCurrency();
  const cupCurrency = currencies.find((c) => c.code === "CUP");
  const formatCup = (amount: number) => {
    if (!cupCurrency || !defaultCurrency) {
      return formatPrice(amount, defaultCurrency || cupCurrency);
    }
    return formatPrice(convertPrice(amount, cupCurrency, defaultCurrency), defaultCurrency);
  };
  const currencyDiscount = Number((defaultCurrency as any)?.discountPercent) || 0;
  const globalMargin = useMarginConfig().globalMargin;
  const [groups, setGroups] = useState<StockAlertGroup[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError("");
    try {
      const result = await getAdminStockAlertsAction(token);
      if (!result.ok) {
        setGroups([]);
        setError(result.error || "No se pudo cargar la lista de espera.");
        return;
      }
      setGroups(result.groups || []);
    } catch {
      setError("No se pudo cargar la lista de espera.");
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return groups;
    return groups
      .map((group) => ({
        ...group,
        items: group.items.filter(
          (item) =>
            item.productName.toLowerCase().includes(term) ||
            group.userName.toLowerCase().includes(term) ||
            group.userEmail.toLowerCase().includes(term)
        ),
      }))
      .filter((group) => group.items.length > 0);
  }, [groups, search]);

  const totals = useMemo(() => {
    const items = groups.flatMap((group) => group.items);
    return {
      people: groups.length,
      waiting: items.length,
      available: items.filter((item) => item.inStock).length,
    };
  }, [groups]);

  const markNotified = async (id: string, notified: boolean) => {
    if (!token) return;
    setBusyId(id);
    try {
      const result = await setStockAlertNotifiedAction(id, notified, token);
      if (!result.success) {
        toast.error(result.error || "No se pudo actualizar la espera.");
        return;
      }
      setGroups((current) =>
        current.map((group) => ({
          ...group,
          items: group.items.map((item) =>
            item.id === id
              ? { ...item, status: notified ? "notified" : "waiting" }
              : item
          ),
        }))
      );
      toast.success(notified ? "Marcado como avisado." : "Vuelto a pendiente.");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader className="pb-0">
            <CardTitle className="text-xs font-medium text-muted-foreground sm:text-sm">
              Clientes en espera
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xl font-bold sm:text-2xl">{totals.people}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-0">
            <CardTitle className="text-xs font-medium text-muted-foreground sm:text-sm">
              Productos pedidos
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xl font-bold sm:text-2xl">{totals.waiting}</p>
          </CardContent>
        </Card>
        <Card className="col-span-2 lg:col-span-1">
          <CardHeader className="pb-0">
            <CardTitle className="text-xs font-medium text-muted-foreground sm:text-sm">
              Ya disponibles
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xl font-bold text-emerald-600 sm:text-2xl">
              {totals.available}
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardContent className="flex flex-col gap-3 p-4 sm:flex-row">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Buscar por cliente o producto…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>
          <Button
            variant="outline"
            className="gap-2"
            onClick={() => void load()}
            disabled={loading}
          >
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <RefreshCw className="h-4 w-4" />
            )}
            Actualizar
          </Button>
        </CardContent>
      </Card>

      {loading && groups.length === 0 ? (
        <div className="flex items-center justify-center gap-2 py-16 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" /> Cargando lista de espera…
        </div>
      ) : error ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            {error}
          </CardContent>
        </Card>
      ) : filtered.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center py-12 text-center">
            <BellRing className="mb-3 h-8 w-8 text-muted-foreground" />
            <p className="font-medium">Nadie está esperando un producto</p>
            <p className="mt-1 max-w-sm text-sm text-muted-foreground">
              Cuando un cliente toque «Avísame» en un producto agotado,
              aparecerá aquí con su listado.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {filtered.map((group) => (
            <Card key={group.userId} className="overflow-hidden">
              <CardHeader className="flex flex-row items-center justify-between gap-3 space-y-0 border-b bg-muted/30 px-4 py-3">
                <div className="min-w-0">
                  <CardTitle className="flex items-center gap-2 text-sm">
                    <UserIcon className="h-4 w-4 text-muted-foreground" />
                    <span className="truncate">
                      {group.userName || "Cliente sin nombre"}
                    </span>
                  </CardTitle>
                  {group.userEmail && (
                    <p className="mt-0.5 flex items-center gap-1 truncate text-xs text-muted-foreground">
                      <Mail className="h-3 w-3" />
                      {group.userEmail}
                    </p>
                  )}
                </div>
                <span className="shrink-0 rounded-full bg-background px-2 py-0.5 text-xs font-medium tabular-nums">
                  {group.items.length} producto
                  {group.items.length !== 1 && "s"}
                </span>
              </CardHeader>
              <CardContent className="p-0">
                <ul className="divide-y">
                  {group.items.map((item) => (
                    <li
                      key={item.id}
                      className="flex flex-wrap items-center justify-between gap-2 px-4 py-3"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-md bg-muted">
                          <ProductImage
                            image={item.image || ""}
                            alt={item.productName || "Producto"}
                            width={96}
                            sizes="48px"
                          />
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium">
                            {item.productName || "Producto"}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {item.quantity} unidad{item.quantity !== 1 && "es"}
                            {item.price > 0 && (
                              <>
                                {" · "}
                                {formatCup(
                                  displayProductCupPrice(
                                    item.price,
                                    { globalMargin, productMargin: item.priceMargin ?? null },
                                    defaultCurrency?.code,
                                    currencyDiscount
                                  )
                                )}
                                {item.unit ? ` / ${item.unit}` : ""}
                              </>
                            )}
                            {" · "}
                            {formatOrderDate(item.createdAt)}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span
                          className={cn(
                            "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium",
                            item.inStock
                              ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400"
                              : "bg-muted text-muted-foreground"
                          )}
                        >
                          {item.inStock ? (
                            <>
                              <CheckCircle2 className="h-3 w-3" /> Ya disponible
                            </>
                          ) : (
                            "Sin stock"
                          )}
                        </span>
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-8"
                          disabled={busyId === item.id}
                          onClick={() =>
                            void markNotified(
                              item.id,
                              item.status !== "notified"
                            )
                          }
                        >
                          {busyId === item.id ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : item.status === "notified" ? (
                            "Pendiente"
                          ) : (
                            "Marcar avisado"
                          )}
                        </Button>
                      </div>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
