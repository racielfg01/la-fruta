"use client";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { LocationSelector } from "@/components/location-selector";
import type { UserLocation } from "@/lib/store";

/**
 * Diálogo para elegir la zona de entrega. Se monta solo al abrirlo: Radix
 * Dialog (~10 KB gzip) no debe viajar en el primer render de la portada.
 */
export interface LocationDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  userLocation?: UserLocation | null;
  onSelect: (location: UserLocation) => void;
}

export function LocationDialog({
  open,
  onOpenChange,
  userLocation,
  onSelect,
}: LocationDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="pr-8">
            {userLocation
              ? "Cambiar zona de entrega"
              : "¿Dónde entregamos tu pedido?"}
          </DialogTitle>
          <DialogDescription>
            {userLocation
              ? "Elige otra provincia o municipio para ver otra disponibilidad."
              : "Selecciona tu provincia y municipio para ver los productos disponibles en tu zona."}
          </DialogDescription>
        </DialogHeader>
        <LocationSelector
          initial={userLocation || undefined}
          onComplete={(loc) => {
            onSelect(loc);
            onOpenChange(false);
          }}
        />
      </DialogContent>
    </Dialog>
  );
}
