"use client";

import { SlidersHorizontal } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

/** Botón que abre la hoja. Ligero: no arrastra la hoja ni Radix Dialog. */
export function FiltersTrigger({
  activeCount,
  onClick,
}: {
  activeCount: number;
  onClick: () => void;
}) {
  return (
    <Button
      variant="outline"
      onClick={onClick}
      className="relative h-11 shrink-0 gap-2"
    >
      <SlidersHorizontal className="h-4 w-4" />
      <span className="hidden sm:inline">Filtros</span>
      {activeCount > 0 && (
        <Badge className="absolute -right-1.5 -top-1.5 h-5 min-w-5 rounded-full px-1.5 text-xs">
          {activeCount}
        </Badge>
      )}
    </Button>
  );
}
