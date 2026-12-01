import type { Order } from "./admin-store";

/** Orden lineal del fulfillment; refleja `VALID_ORDER_TRANSITIONS` en app/actions/admin.ts. */
export const ORDER_FLOW: Order["status"][] = [
  "pending",
  "confirmed",
  "preparing",
  "shipped",
  "delivered",
];

export const ORDER_STATUS_LABELS: Record<Order["status"], string> = {
  pending: "Pendiente",
  confirmed: "Confirmado",
  preparing: "Preparando",
  shipped: "Enviado",
  delivered: "Entregado",
  cancelled: "Cancelado",
};

export const PAYMENT_STATUS_LABELS: Record<Order["paymentStatus"], string> = {
  pending: "Pendiente",
  paid: "Pagado",
  refunded: "Reembolsado",
};

export function nextOrderStatus(status: Order["status"]): Order["status"] | null {
  const index = ORDER_FLOW.indexOf(status);
  if (index < 0 || index === ORDER_FLOW.length - 1) return null;
  return ORDER_FLOW[index + 1];
}

/** El servidor solo permite cancelar antes de enviar. */
export function canCancelOrder(status: Order["status"]): boolean {
  return status === "pending" || status === "confirmed" || status === "preparing";
}

/** Color sólido de la franja de estado en el historial de órdenes. */
const ORDER_STATUS_ACCENTS: Record<Order["status"], string> = {
  pending: "bg-yellow-400",
  confirmed: "bg-blue-400",
  preparing: "bg-orange-400",
  shipped: "bg-purple-400",
  delivered: "bg-green-500",
  cancelled: "bg-red-500",
};

export function orderStatusAccentClass(status: Order["status"]): string {
  return ORDER_STATUS_ACCENTS[status];
}

export function paymentMethodLabel(method: string): string {
  switch (method) {
    case "cash":
      return "Efectivo";
    case "transfer":
      return "Transferencia";
    case "transfer_cup":
      return "Transferencia CUP";
    default:
      return method || "No especificado";
  }
}
