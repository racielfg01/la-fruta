/**
 * Lista de espera de productos agotados.
 *
 * Una fila de `stock_alerts` es "este usuario quiere que le avisemos cuando
 * `product_id` vuelva a tener stock". El estado vive en `status`:
 * `waiting` mientras se espera, `notified` cuando ya se avisó.
 */

export const STOCK_ALERT_WAITING = "waiting";
export const STOCK_ALERT_NOTIFIED = "notified";

/** Tope de unidades que se pueden pedir en la lista de espera. */
export const MAX_STOCK_ALERT_QUANTITY = 99;

export interface StockAlertItem {
  id: string;
  productId: string;
  productName: string;
  quantity: number;
  status: string;
  createdAt: string;
  /** Disponibilidad actual del producto, para pintar el estado en la lista. */
  inStock: boolean;
  /** Datos vivos del producto para mostrar imagen y precio en la lista. */
  image: string;
  unit: string;
  price: number;
  priceMargin: number | null;
}

export interface StockAlertGroup {
  userId: string;
  userName: string;
  userEmail: string;
  items: StockAlertItem[];
}

export interface RawStockAlert {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  productId: string;
  productName: string;
  quantity: number;
  status: string;
  createdAt: string;
  inStock: boolean;
  image?: string;
  unit?: string;
  price?: number;
  priceMargin?: number | null;
}

/** Cantidad saneada: entero entre 1 y el tope. */
export function normalizeStockAlertQuantity(value: unknown): number {
  const qty = Math.floor(Number(value));
  if (!Number.isFinite(qty) || qty < 1) return 1;
  return Math.min(qty, MAX_STOCK_ALERT_QUANTITY);
}

/**
 * Agrupa las esperas por usuario para la pestaña del admin. Dentro de cada
 * usuario, primero los productos que ya volvieron (para avisar) y luego por
 * fecha descendente.
 */
export function groupStockAlerts(alerts: RawStockAlert[]): StockAlertGroup[] {
  const byUser = new Map<string, StockAlertGroup>();
  for (const alert of alerts) {
    const group = byUser.get(alert.userId) || {
      userId: alert.userId,
      userName: alert.userName,
      userEmail: alert.userEmail,
      items: [],
    };
    group.items.push({
      id: alert.id,
      productId: alert.productId,
      productName: alert.productName,
      quantity: alert.quantity,
      status: alert.status,
      createdAt: alert.createdAt,
      inStock: alert.inStock,
      image: alert.image || "",
      unit: alert.unit || "",
      price: Number(alert.price) || 0,
      priceMargin: alert.priceMargin ?? null,
    });
    byUser.set(alert.userId, group);
  }

  const groups = Array.from(byUser.values());
  for (const group of groups) {
    group.items.sort((a, b) => {
      if (a.inStock !== b.inStock) return a.inStock ? -1 : 1;
      return b.createdAt.localeCompare(a.createdAt);
    });
  }
  groups.sort((a, b) => {
    const aAvailable = a.items.some((item) => item.inStock);
    const bAvailable = b.items.some((item) => item.inStock);
    if (aAvailable !== bAvailable) return aAvailable ? -1 : 1;
    return (a.userName || a.userEmail).localeCompare(b.userName || b.userEmail);
  });
  return groups;
}

/** Cuántos productos de la lista ya volvieron a estar disponibles. */
export function availableStockAlertCount(alerts: RawStockAlert[]): number {
  return alerts.filter((alert) => alert.inStock).length;
}
