"use client";

import { Check, Leaf } from "lucide-react";

import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Slider } from "@/components/ui/slider";
import { categoryIcon } from "@/lib/category-icons";
import { getCategoryLabel } from "@/lib/category-labels";

/**
 * Contenido del panel de filtros (categorías, rango de precio y
 * disponibilidad). Vive en su propio módulo porque arrastra Radix Slider y
 * Checkbox (~25 KB): se carga bajo demanda, no en el primer render de la
 * portada.
 */

const categoryConfig: Record<
  string,
  { color: string; bgColor: string }
> = {
  Fruits: { color: "text-emerald-600", bgColor: "bg-emerald-50" },
  Citrus: { color: "text-orange-600", bgColor: "bg-orange-50" },
  Berries: { color: "text-pink-600", bgColor: "bg-pink-50" },
  Tropical: { color: "text-amber-600", bgColor: "bg-amber-50" },
  Melons: { color: "text-green-600", bgColor: "bg-green-50" },
};

export interface StoreFilterContentProps {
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
}

export function StoreFilterContent({
  categories,
  selectedCategories,
  toggleCategory,
  priceRange,
  setPriceRange,
  maxPrice,
  showOnlyInStock,
  setShowOnlyInStock,
  categoryCounts,
  categoryIcons,
}: StoreFilterContentProps) {
  return (
    <div className="space-y-6">
      <div>
        <h4 className="mb-2.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          Categorías
        </h4>
        <div className="space-y-0.5">
          {categories.map((category) => {
            const config = categoryConfig[category] || categoryConfig.Fruits;
            const count = categoryCounts[category] || 0;
            const isSelected = selectedCategories.includes(category);

            return (
              <label
                key={category}
                className={`flex cursor-pointer items-center gap-2.5 rounded-md px-2 py-2 text-sm transition-colors ${
                  isSelected ? "bg-primary/10" : "hover:bg-muted"
                }`}
              >
                <Checkbox
                  checked={isSelected}
                  onCheckedChange={() => toggleCategory(category)}
                />
                <span
                  className={`flex h-5 w-5 items-center justify-center rounded ${config.bgColor}`}
                >
                  {categoryIcon(category, categoryIcons) ? (
                    <img
                      src={categoryIcon(category, categoryIcons)!}
                      alt=""
                      aria-hidden="true"
                      className="h-4 w-4 object-contain"
                    />
                  ) : (
                    <Leaf className={`h-3 w-3 ${config.color}`} />
                  )}
                </span>
                <span className="flex-1 font-medium">
                  {getCategoryLabel(category)}
                </span>
                <span className="text-xs tabular-nums text-muted-foreground">
                  {count}
                </span>
              </label>
            );
          })}
        </div>
      </div>

      <div>
        <h4 className="mb-2.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          Rango de precio
        </h4>
        <div className="space-y-3">
          <Slider
            value={[priceRange[0], priceRange[1]]}
            onValueChange={(value) => setPriceRange([value[0], value[1]])}
            max={Math.ceil(maxPrice)}
            step={0.5}
          />
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">
                $
              </span>
              <Input
                type="number"
                value={priceRange[0]}
                onChange={(e) =>
                  setPriceRange([Number(e.target.value), priceRange[1]])
                }
                className="h-9 pl-6 text-sm"
                min={0}
                max={priceRange[1]}
              />
            </div>
            <span className="text-muted-foreground">–</span>
            <div className="relative flex-1">
              <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">
                $
              </span>
              <Input
                type="number"
                value={priceRange[1]}
                onChange={(e) =>
                  setPriceRange([priceRange[0], Number(e.target.value)])
                }
                className="h-9 pl-6 text-sm"
                min={priceRange[0]}
                max={maxPrice}
              />
            </div>
          </div>
        </div>
      </div>

      <div>
        <h4 className="mb-2.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          Disponibilidad
        </h4>
        <label
          className={`flex cursor-pointer items-center gap-2.5 rounded-md px-2 py-2 text-sm transition-colors ${
            showOnlyInStock ? "bg-primary/10" : "hover:bg-muted"
          }`}
        >
          <Checkbox
            checked={showOnlyInStock}
            onCheckedChange={(checked) =>
              setShowOnlyInStock(checked as boolean)
            }
          />
          <span className="flex h-5 w-5 items-center justify-center rounded bg-emerald-50">
            <Check className="h-3 w-3 text-emerald-600" />
          </span>
          <span className="font-medium">Solo en stock</span>
        </label>
      </div>
    </div>
  );
}
