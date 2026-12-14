/**
 * Total de una orden en CUP base: subtotal (con margen si la orden es en CUP)
 * + cuota de envío (de la zona).
 */

function nonNegativeNumber(value: unknown): number {
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0) return 0;
  return n;
}

export function orderTotalCup(
  subtotalCup: number,
  deliveryFeeCup: number
): number {
  const subtotal = Number(subtotalCup) || 0;
  const delivery = nonNegativeNumber(deliveryFeeCup);
  return Math.round((subtotal + delivery) * 100) / 100;
}
