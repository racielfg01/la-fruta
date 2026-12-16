/**
 * Franja horaria de entrega que el cliente elige en el checkout.
 *
 * Se guarda como texto corto (`morning`/`afternoon`) en `orders.delivery_slot`
 * y se traduce a etiqueta solo al mostrarla, para que el valor guardado no
 * dependa del idioma de la interfaz.
 */

export type DeliverySlot = "morning" | "afternoon";

export const DELIVERY_SLOTS: { value: DeliverySlot; label: string; hint: string }[] = [
  { value: "morning", label: "Mañana", hint: "De 8:00 a 12:00" },
  { value: "afternoon", label: "Tarde", hint: "De 12:00 a 18:00" },
];

const LABELS: Record<DeliverySlot, string> = {
  morning: "Mañana",
  afternoon: "Tarde",
};

/** Etiqueta legible de una franja; cadena vacía si no hay franja guardada. */
export function deliverySlotLabel(value: unknown): string {
  if (value === "morning" || value === "afternoon") return LABELS[value];
  return "";
}

/** Solo acepta los valores conocidos: cualquier otra cosa se descarta. */
export function normalizeDeliverySlot(value: unknown): DeliverySlot | "" {
  return value === "morning" || value === "afternoon" ? value : "";
}
