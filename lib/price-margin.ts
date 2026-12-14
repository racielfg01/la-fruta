/**
 * Margen de ganancia y descuento por moneda sobre precios en CUP.
 *
 * - El margen (%) es la ganancia sobre el precio base. Se aplica siempre para
 *   obtener el precio en CUP (precio base + margen).
 * - El descuento (%) es configurable por moneda y se aplica sobre ese precio
 *   en CUP ya con margen. Por defecto es 0 para todas las monedas.
 *
 * Ejemplo: base 1000, margen 20% => 1200 CUP; descuento USD 6% => 1128 CUP.
 */

export interface MarginConfig {
  /** Margen global definido en la configuración de la tienda (%). */
  globalMargin?: number | null;
  /** Margen opcional del producto; si existe, sobrescribe el global. */
  productMargin?: number | null;
}

function finiteOr(value: number | null | undefined): number | null {
  return Number.isFinite(value as number) ? Number(value) : null;
}

/** Margen efectivo en %: el del producto manda, si no, el global; nunca negativo. */
export function effectiveMargin(cfg: MarginConfig = {}): number {
  const product = finiteOr(cfg.productMargin);
  if (product !== null) return Math.max(0, product);
  const global = finiteOr(cfg.globalMargin);
  return global !== null ? Math.max(0, global) : 0;
}

export function currencyDiscountPercent(value: number | null | undefined): number {
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) return 0;
  return Math.min(100, n);
}

/**
 * Precio CUP con margen aplicado y redondeo a 2 decimales.
 */
export function effectiveCupPrice(cupBase: number, cfg: MarginConfig = {}): number {
  const base = Number(cupBase) || 0;
  const margin = effectiveMargin(cfg);
  const adjusted = margin === 0 ? base : base * (1 + margin / 100);
  return Math.round(adjusted * 100) / 100;
}

/**
 * Precio CUP final para una moneda: precio con margen menos el descuento de la moneda.
 */
export function currencyFinalCupPrice(
  cupBase: number,
  cfg: MarginConfig = {},
  discountPercent: number | null | undefined = 0
): number {
  const withMargin = effectiveCupPrice(cupBase, cfg);
  const discount = currencyDiscountPercent(discountPercent);
  if (discount === 0) return withMargin;
  return Math.round(withMargin * (1 - discount / 100) * 100) / 100;
}

/**
 * Precio que se MUESTRA del producto en CUP base para la moneda indicada.
 * Se calcula como precio con margen menos el descuento configurado de esa moneda.
 */
export function displayProductCupPrice(
  cupBase: number,
  cfg: MarginConfig,
  _displayCurrencyCode: string | undefined,
  discountPercent: number | null | undefined = 0
): number {
  return currencyFinalCupPrice(cupBase, cfg, discountPercent);
}

/**
 * Precio con el que se cobra un ítem de orden para la moneda indicada.
 * Se calcula como precio con margen menos el descuento configurado de esa moneda.
 */
export function orderItemPrice(
  cupBase: number,
  cfg: MarginConfig,
  _orderCurrencyCode: string,
  discountPercent: number | null | undefined = 0
): number {
  return currencyFinalCupPrice(cupBase, cfg, discountPercent);
}
