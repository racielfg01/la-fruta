/**
 * Ahorro por pagar en una moneda distinta.
 *
 * Cada producto: precio base + margen (ganancia) = precio CUP.
 * Luego se aplica el descuento (%) configurado para la moneda de pago.
 * El ahorro compara dos monedas (ej. CUP vs USD).
 *
 * Todos los importes están en CUP.
 */

export interface SavingItem {
  /** Precio base del producto, en CUP. */
  basePriceCup: number;
  /** Unidades en el carrito. */
  quantity: number;
  /** Margen efectivo de este producto, en %. */
  marginPct: number;
}

export interface SavingBreakdown {
  /** Total pagando en la moneda "desde" (ej. CUP), en CUP. */
  totalWithMarginCup: number;
  /** Total pagando en la moneda "a" (ej. USD), en CUP. */
  totalWithoutMarginCup: number;
  /** Cuánto se ahorra al pagar en la moneda "a", en CUP. */
  savingCup: number;
  /** Ahorro como % del total "desde" (0 si no hay ahorro). */
  savingPct: number;
}

function nonNegative(value: number | undefined | null): number {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

function clampPct(value: number | undefined | null): number {
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) return 0;
  return Math.min(100, n);
}

/**
 * Compara el total entre dos monedas (descuentos distintos).
 */
export function currencySavingForItems(
  items: SavingItem[],
  extra?: { deliveryFeeCup?: number; fromDiscountPercent?: number; toDiscountPercent?: number },
): SavingBreakdown {
  const delivery = nonNegative(extra?.deliveryFeeCup);
  const fromDiscount = clampPct(extra?.fromDiscountPercent);
  const toDiscount = clampPct(extra?.toDiscountPercent);

  let fromTotal = 0;
  let toTotal = 0;
  for (const item of items) {
    const base = nonNegative(item.basePriceCup) * Math.max(0, Number(item.quantity) || 0);
    const margin = clampPct(item.marginPct);
    const withMargin = base * (1 + margin / 100);
    fromTotal += withMargin * (1 - fromDiscount / 100);
    toTotal += withMargin * (1 - toDiscount / 100);
  }

  const totalWithMarginCup = Math.round((fromTotal + delivery) * 100) / 100;
  const totalWithoutMarginCup = Math.round((toTotal + delivery) * 100) / 100;
  const savingCup = Math.round((totalWithMarginCup - totalWithoutMarginCup) * 100) / 100;

  return {
    totalWithMarginCup,
    totalWithoutMarginCup,
    savingCup,
    savingPct:
      totalWithMarginCup > 0 && savingCup > 0
        ? Math.round((savingCup / totalWithMarginCup) * 100)
        : 0,
  };
}

export interface SavingInput {
  itemsSubtotalCup: number;
  marginPct: number;
  deliveryFeeCup?: number;
  fromDiscountPercent?: number;
  toDiscountPercent?: number;
}

/** Conveniencia para un subtotal con un solo margen. */
export function cupSaving(input: SavingInput): SavingBreakdown {
  const items = nonNegative(input.itemsSubtotalCup);
  const margin = clampPct(input.marginPct);
  return currencySavingForItems(
    [{ basePriceCup: items, quantity: 1, marginPct: margin }],
    {
      deliveryFeeCup: input.deliveryFeeCup,
      fromDiscountPercent: input.fromDiscountPercent ?? 0,
      toDiscountPercent: input.toDiscountPercent ?? 0,
    }
  );
}

/** Compat: nombre anterior. Compara desde descuento 0 hacia descuento 0 (sin ahorro) por defecto. */
export function cupSavingForItems(
  items: SavingItem[],
  extra?: { deliveryFeeCup?: number; fromDiscountPercent?: number; toDiscountPercent?: number },
): SavingBreakdown {
  return currencySavingForItems(items, extra);
}

/** Diferencia en CUP entre precio con margen y precio con descuento de moneda. */
export function productSavingCup(basePriceCup: number, marginPct: number, discountPercent = 0): number {
  const base = nonNegative(basePriceCup);
  const margin = clampPct(marginPct);
  const discount = clampPct(discountPercent);
  const cupPrice = base * (1 + margin / 100);
  const otherPrice = cupPrice * (1 - discount / 100);
  return Math.round((cupPrice - otherPrice) * 100) / 100;
}

/** Importe en CUP con separador de miles y sin decimales: "1 250 CUP". */
export function formatCupAmount(amount: number): string {
  const n = Math.round(Number(amount) || 0);
  const sign = n < 0 ? "-" : "";
  const digits = String(Math.abs(n));
  const grouped = digits.replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  return `${sign}${grouped} CUP`;
}
