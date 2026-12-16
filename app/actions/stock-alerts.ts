// Lista de espera de productos agotados.
//
// El cliente apunta un producto sin stock desde la portada o su ficha; la
// lista se ve en el carrito (pestaña propia) y el admin la consulta en
// Órdenes → En espera para avisar cuando vuelva a haber mercancía.
"use server";

import { verifySession, isUnavailableSession } from "@/lib/verify-session";
import { getAdminPB, getAllRecords, sanitize } from "@/lib/pocketbase";
import { requirePermission } from "@/lib/admin-auth";
import {
  STOCK_ALERT_NOTIFIED,
  STOCK_ALERT_WAITING,
  groupStockAlerts,
  normalizeStockAlertQuantity,
  type RawStockAlert,
  type StockAlertGroup,
  type StockAlertItem,
} from "@/lib/stock-alerts";
import { toIsoDate } from "@/lib/order-dates";

export interface StockAlertsResult {
  ok: boolean;
  items?: StockAlertItem[];
  error?: string;
}

interface ProductSnapshot {
  inStock: boolean;
  name: string;
  image: string;
  unit: string;
  price: number;
  priceMargin: number | null;
}

function mapAlert(
  record: any,
  snapshot: ProductSnapshot | undefined
): StockAlertItem {
  return {
    id: record.id,
    productId: record.product_id,
    productName: snapshot?.name || record.product_name || "",
    quantity: Number(record.quantity) || 1,
    status: record.status || STOCK_ALERT_WAITING,
    createdAt: toIsoDate(record.created),
    inStock: snapshot?.inStock === true,
    image: snapshot?.image || "",
    unit: snapshot?.unit || "",
    price: snapshot?.price || 0,
    priceMargin: snapshot?.priceMargin ?? null,
  };
}

/** Estado actual de stock de un conjunto de productos. */
async function stockByProductId(
  pb: any,
  productIds: string[]
): Promise<Map<string, ProductSnapshot>> {
  const map = new Map<string, ProductSnapshot>();
  const clean = Array.from(new Set(productIds.filter(Boolean)));
  if (clean.length === 0) return map;
  const filter = clean.map((id) => `id="${id.replace(/"/g, "")}"`).join(" || ");
  const products = await getAllRecords<any>(pb, "products", { filter }).catch(
    () => [] as any[]
  );
  for (const product of products) {
    map.set(String(product.id), {
      inStock:
        product.in_stock !== false && (Number(product.stock) || 0) > 0,
      name: product.name || "",
      image: product.image || "",
      unit: product.unit || "",
      price: Number(product.price) || 0,
      priceMargin:
        product.price_margin != null && product.price_margin !== ""
          ? Number(product.price_margin)
          : null,
    });
  }
  return map;
}

/** Lista de espera del usuario autenticado (pestaña del carrito). */
export async function getMyStockAlertsAction(
  token: string
): Promise<StockAlertsResult> {
  let userId: string;
  try {
    const session = await verifySession(token);
    userId = session.userId;
  } catch (error) {
    if (isUnavailableSession(error)) {
      return { ok: false, error: "No se pudo comprobar tu sesión." };
    }
    throw error;
  }

  try {
    const pb = await getAdminPB();
    const records = await getAllRecords<any>(pb, "stock_alerts", {
      filter: `user = "${sanitize(userId)}"`,
      sort: "-created",
    });
    const stock = await stockByProductId(
      pb,
      records.map((record: any) => String(record.product_id))
    );
    const items = records.map((record: any) =>
      mapAlert(record, stock.get(String(record.product_id)))
    );
    return { ok: true, items };
  } catch {
    return { ok: false, error: "No se pudo cargar tu lista de espera." };
  }
}

export interface AddStockAlertResult {
  success: boolean;
  error?: string;
  /** La fila ya existía: solo se sumó la cantidad pedida. */
  updated?: boolean;
}

/**
 * Apunta un producto agotado. Si ya estaba en la lista se suma la cantidad
 * (con tope), en vez de crear una fila repetida.
 */
export async function addStockAlertAction(
  input: {
    productId: string;
    quantity?: number;
    /**
     * `add` (por defecto) suma a la cantidad ya apuntada; `set` fija la
     * cantidad exacta que eligió el cliente en el diálogo.
     */
    mode?: "add" | "set";
  },
  token: string
): Promise<AddStockAlertResult> {
  let userId: string;
  try {
    const session = await verifySession(token);
    userId = session.userId;
  } catch (error) {
    if (isUnavailableSession(error)) {
      return { success: false, error: "No se pudo comprobar tu sesión." };
    }
    throw error;
  }

  const productId = String(input.productId || "").trim();
  if (!productId) return { success: false, error: "Producto no válido." };
  const quantity = normalizeStockAlertQuantity(input.quantity);
  const mode = input.mode === "set" ? "set" : "add";

  try {
    const pb = await getAdminPB();
    const product = await pb
      .collection("products")
      .getOne(productId)
      .catch(() => null);
    if (!product) {
      return { success: false, error: "Ese producto ya no existe." };
    }
    const inStock =
      (product as any).in_stock !== false &&
      (Number((product as any).stock) || 0) > 0;
    if (inStock) {
      return {
        success: false,
        error: "Ese producto ya está disponible: agrégalo al carrito.",
      };
    }

    const existing = await getAllRecords<any>(pb, "stock_alerts", {
      filter: `user = "${sanitize(userId)}" && product_id = "${sanitize(productId)}"`,
    });
    if (existing.length > 0) {
      const record = existing[0];
      const nextQuantity =
        mode === "set"
          ? quantity
          : normalizeStockAlertQuantity((Number(record.quantity) || 1) + quantity);
      await pb.collection("stock_alerts").update(record.id, {
        quantity: nextQuantity,
        product_name: (product as any).name || record.product_name || "",
        status: STOCK_ALERT_WAITING,
        notified: false,
      });
      return { success: true, updated: true };
    }

    await pb.collection("stock_alerts").create({
      user: userId,
      product_id: productId,
      product_name: (product as any).name || "",
      quantity,
      status: STOCK_ALERT_WAITING,
      notified: false,
    });
    return { success: true };
  } catch {
    return { success: false, error: "No se pudo guardar en la lista de espera." };
  }
}

/** Quita un producto de la lista de espera del propio usuario. */
export async function removeStockAlertAction(
  id: string,
  token: string
): Promise<{ success: boolean; error?: string }> {
  let userId: string;
  try {
    const session = await verifySession(token);
    userId = session.userId;
  } catch (error) {
    if (isUnavailableSession(error)) {
      return { success: false, error: "No se pudo comprobar tu sesión." };
    }
    throw error;
  }

  try {
    const pb = await getAdminPB();
    const record = await pb
      .collection("stock_alerts")
      .getOne(id)
      .catch(() => null);
    if (!record || record.user !== userId) {
      return { success: false, error: "No encontrado." };
    }
    await pb.collection("stock_alerts").delete(id);
    return { success: true };
  } catch {
    return { success: false, error: "No se pudo quitar de la lista." };
  }
}

export interface AdminStockAlertsResult {
  ok: boolean;
  groups?: StockAlertGroup[];
  error?: string;
}

/** Lista de espera de todos los usuarios, agrupada por persona. */
export async function getAdminStockAlertsAction(
  token: string
): Promise<AdminStockAlertsResult> {
  try {
    await requirePermission(token, "orders");
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error ? error.message : "No autorizado.",
    };
  }

  try {
    const pb = await getAdminPB();
    const records = await getAllRecords<any>(pb, "stock_alerts", {
      sort: "-created",
      expand: "user",
    });
    const stock = await stockByProductId(
      pb,
      records.map((record: any) => String(record.product_id))
    );
    const raw: RawStockAlert[] = records.map((record: any) => ({
      id: record.id,
      userId: String(record.user),
      userName: record.expand?.user?.name || "",
      userEmail: record.expand?.user?.email || "",
      productId: String(record.product_id),
      productName:
        stock.get(String(record.product_id))?.name ||
        record.product_name ||
        "",
      quantity: Number(record.quantity) || 1,
      status: record.status || STOCK_ALERT_WAITING,
      createdAt: toIsoDate(record.created),
      inStock: stock.get(String(record.product_id))?.inStock === true,
      image: stock.get(String(record.product_id))?.image || "",
      unit: stock.get(String(record.product_id))?.unit || "",
      price: stock.get(String(record.product_id))?.price || 0,
      priceMargin: stock.get(String(record.product_id))?.priceMargin ?? null,
    }));
    return { ok: true, groups: groupStockAlerts(raw) };
  } catch {
    return { ok: false, error: "No se pudo cargar la lista de espera." };
  }
}

/** Marca una espera como avisada (o la devuelve a pendiente). */
export async function setStockAlertNotifiedAction(
  id: string,
  notified: boolean,
  token: string
): Promise<{ success: boolean; error?: string }> {
  try {
    await requirePermission(token, "orders");
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "No autorizado.",
    };
  }

  try {
    const pb = await getAdminPB();
    await pb.collection("stock_alerts").update(id, {
      status: notified ? STOCK_ALERT_NOTIFIED : STOCK_ALERT_WAITING,
      notified: !!notified,
    });
    return { success: true };
  } catch {
    return { success: false, error: "No se pudo actualizar la espera." };
  }
}
