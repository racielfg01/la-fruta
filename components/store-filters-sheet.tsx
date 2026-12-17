"use client";

import { ArrowUpDown } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { StoreFilterContent } from "@/components/store-filter-content";
import type { SortOption } from "@/lib/store-sort";

/**
 * Hoja lateral de filtros (móvil y tableta). Vive en su propio módulo porque
 * arrastra Radix Dialog, Select, Slider y Checkbox (~45 KB gzip): se monta solo
 * cuando el cliente abre «Filtros», nunca en el primer render de la portada.
 */
export interface StoreFiltersSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  categories: string[];
  categoryIcons?: Record<string, string>;
  selectedCategories: string[];
  toggleCategory: (category: string) => void;
  priceRange: [number, number];
  setPriceRange: (range: [number, number]) => void;
  maxPrice: number;
  showOnlyInStock: boolean;
  setShowOnlyInStock: (value: boolean) => void;
  categoryCounts: Record<string, number>;
  sortBy: SortOption;
  setSortBy: (value: SortOption) => void;
  sortLabels: Record<SortOption, string>;
  hasActiveFilters: boolean;
  clearFilters: () => void;
  resultCount: number;
}

export function StoreFiltersSheet({
  open,
  onOpenChange,
  categories,
  categoryIcons,
  selectedCategories,
  toggleCategory,
  priceRange,
  setPriceRange,
  maxPrice,
  showOnlyInStock,
  setShowOnlyInStock,
  categoryCounts,
  sortBy,
  setSortBy,
  sortLabels,
  hasActiveFilters,
  clearFilters,
  resultCount,
}: StoreFiltersSheetProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="flex w-full max-w-sm flex-col p-0">
        <SheetHeader className="border-b p-5">
          <SheetTitle className="flex items-center justify-between">
            Filtros
            {hasActiveFilters && (
              <Button
                variant="ghost"
                size="sm"
                onClick={clearFilters}
                className="h-8 text-xs text-muted-foreground"
              >
                Limpiar
              </Button>
            )}
          </SheetTitle>
        </SheetHeader>

        <div className="flex-1 overflow-y-auto p-5">
          <div className="mb-6">
            <h4 className="mb-2.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Ordenar por
            </h4>
            <Select
              value={sortBy}
              onValueChange={(v) => setSortBy(v as SortOption)}
            >
              <SelectTrigger className="h-11 w-full">
                <ArrowUpDown className="h-4 w-4 text-muted-foreground" />
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {(Object.keys(sortLabels) as SortOption[]).map((key) => (
                  <SelectItem key={key} value={key}>
                    {sortLabels[key]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <StoreFilterContent
            categories={categories}
            selectedCategories={selectedCategories}
            toggleCategory={toggleCategory}
            priceRange={priceRange}
            setPriceRange={setPriceRange}
            maxPrice={maxPrice}
            showOnlyInStock={showOnlyInStock}
            setShowOnlyInStock={setShowOnlyInStock}
            categoryCounts={categoryCounts}
            categoryIcons={categoryIcons}
          />
        </div>

        <div className="border-t p-4">
          <SheetClose asChild>
            <Button className="w-full" size="lg">
              Ver {resultCount} producto{resultCount !== 1 ? "s" : ""}
            </Button>
          </SheetClose>
        </div>
      </SheetContent>
    </Sheet>
  );
}
