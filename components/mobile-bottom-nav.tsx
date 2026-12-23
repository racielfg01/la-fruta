"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Home,
  Grid3X3,
  ShoppingCart,
  Heart,
  User,
  Leaf,
  Apple,
  Citrus,
  Cherry,
  Grape,
  Carrot,
  Sprout,
  Citrus as Lemon,
  Banana,
  X,
} from "lucide-react";
import { useCartStore } from "@/lib/store";
import { useAuthStore } from "@/lib/auth-context";
import { Badge } from "@/components/ui/badge";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useState, useEffect, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { menuCategories } from "@/lib/category-menu";
import { isSvgImageUrl } from "@/lib/image-url";
import { categoryImageUrl } from "@/lib/image";

interface MobileBottomNavProps {
  categories: string[];
  categoryCounts: Record<string, number>;
  selectedCategories: string[];
  toggleCategory: (category: string) => void;
  clearCategories: () => void;
  /** Imagen real de cada categoría. */
  categoryImages?: Record<string, string>;
  /** Mostrar las categorías como tarjetas con imagen (ajuste del admin). */
  categoryCards?: boolean;
  /** Categorías elegidas y su orden (vacío = todas). */
  categoriesNavList?: string[];
}

const categoryConfig: Record<
  string,
  { icon: typeof Leaf; color: string; bgColor: string }
> = {
  Fruits: { icon: Apple, color: "text-red-600", bgColor: "bg-red-50" },
  Citrus: { icon: Lemon, color: "text-orange-500", bgColor: "bg-orange-50" },
  Berries: { icon: Cherry, color: "text-pink-600", bgColor: "bg-pink-50" },
  Tropical: { icon: Banana, color: "text-yellow-600", bgColor: "bg-yellow-50" },
  Melons: { icon: Grape, color: "text-emerald-600", bgColor: "bg-emerald-50" },
  Vegetables: { icon: Carrot, color: "text-orange-700", bgColor: "bg-orange-50" },
  Roots: { icon: Carrot, color: "text-amber-700", bgColor: "bg-amber-50" },
  Greens: { icon: Leaf, color: "text-green-700", bgColor: "bg-green-50" },
  Herbs: { icon: Sprout, color: "text-emerald-700", bgColor: "bg-emerald-50" },
};

const getCategoryLabel = (category: string): string => {
  const labels: Record<string, string> = {
    Fruits: "Frutas",
    Citrus: "Cítricos",
    Berries: "Bayas",
    Tropical: "Tropicales",
    Melons: "Melones",
    Vegetables: "Verduras",
    Roots: "Tubérculos",
    Greens: "Hortalizas",
    Herbs: "Hierbas",
  };
  return labels[category] || category;
};

/** Alturas alternas para que la cuadrícula se lea como un mosaico. */
const MASONRY_RATIOS = [
  "aspect-[4/5]",
  "aspect-square",
  "aspect-[5/6]",
  "aspect-[4/3]",
  "aspect-[3/4]",
  "aspect-[6/5]",
];

export function MobileBottomNav({
  categories,
  categoryCounts,
  selectedCategories,
  toggleCategory,
  clearCategories,
  categoryImages = {},
  categoryCards = false,
  categoriesNavList,
}: MobileBottomNavProps) {
  const pathname = usePathname();
  const totalItems = useCartStore((state) => state.getTotalItems());
  const { isAuthenticated } = useAuthStore();
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Solo las categorías elegidas en el admin, en su orden; si no hay
  // selección, todas las que tienen productos.
  const visibleCategories = useMemo(
    () => menuCategories(categories, categoriesNavList),
    [categories, categoriesNavList],
  );

  const isActive = (href: string) => {
    if (href === "/") return pathname === "/";
    return pathname.startsWith(href);
  };

  if (pathname === "/cart" || pathname === "/checkout") {
    return null;
  }

  const handleSelect = (category: string) => {
    toggleCategory(category);
    setOpen(false);
  };

  return (
    <>
      <nav className="fixed bottom-0 left-0 right-0 z-50 border-t bg-white pb-[env(safe-area-inset-bottom)] md:hidden">
        <div className="grid grid-cols-5 h-16">
          <Link
            href="/"
            className={`flex flex-col items-center justify-center gap-1 rounded-lg text-xs ${
              isActive("/") ? "bg-green-700 text-white" : "text-slate-600"
            }`}
          >
            <Home className="h-5 w-5" />
            <span>Inicio</span>
          </Link>
          <button
            onClick={() => setOpen(true)}
            className="flex flex-col items-center justify-center gap-1 rounded-lg text-xs text-slate-600"
          >
            <Grid3X3 className="h-5 w-5" />
            <span>Categorías</span>
          </button>
          <Link
            href="/cart"
            data-cart-target="mobile"
            className={`relative flex flex-col items-center justify-center gap-1 rounded-lg text-xs ${
              isActive("/cart") ? "bg-green-700 text-white" : "text-slate-600"
            }`}
          >
            <div className="relative">
              <ShoppingCart className="h-5 w-5" />
              {mounted && totalItems > 0 && (
                <Badge className="absolute -right-2 -top-1 h-4 min-w-4 px-1 text-[10px] bg-destructive text-destructive-foreground">
                  {totalItems}
                </Badge>
              )}
            </div>
            <span>Carrito</span>
          </Link>
          <Link
            href="/favoritos"
            className={`flex flex-col items-center justify-center gap-1 rounded-lg text-xs ${
              isActive("/favoritos") ? "bg-green-700 text-white" : "text-slate-600"
            }`}
          >
            <Heart className="h-5 w-5" />
            <span>Favoritos</span>
          </Link>
          <Link
            href={isAuthenticated ? "/perfil" : "/auth/login"}
            className={`flex flex-col items-center justify-center gap-1 rounded-lg text-xs ${
              isActive("/perfil") || isActive("/auth")
                ? "bg-green-700 text-white"
                : "text-slate-600"
            }`}
          >
            <User className="h-5 w-5" />
            <span>Perfil</span>
          </Link>
        </div>
      </nav>

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="bottom" className="h-[75vh] rounded-t-2xl">
          <SheetHeader>
            <SheetTitle>Categorías</SheetTitle>
          </SheetHeader>
          <div className="mt-4 overflow-y-auto max-h-[calc(75vh-110px)] pb-4">
            {selectedCategories.length > 0 && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  clearCategories();
                  setOpen(false);
                }}
                className="mb-3 rounded-full gap-1.5"
              >
                <X className="h-3.5 w-3.5" />
                Limpiar filtros
              </Button>
            )}

            {categoryCards ? (
              <div className="columns-2 gap-2.5 [column-fill:balance]">
                {visibleCategories.map((category, i) => {
                  const isSelected = selectedCategories.includes(category);
                  const count = categoryCounts[category] || 0;
                  const rawImage = categoryImages[category];
                  const image = rawImage ? categoryImageUrl(rawImage) : "";
                  return (
                    <button
                      key={category}
                      type="button"
                      onClick={() => handleSelect(category)}
                      aria-pressed={isSelected}
                      className={`relative mb-2.5 block w-full break-inside-avoid overflow-hidden rounded-xl text-left ring-offset-2 transition ${
                        MASONRY_RATIOS[i % MASONRY_RATIOS.length]
                      } ${
                        isSelected
                          ? "ring-2 ring-primary ring-offset-background"
                          : "ring-1 ring-border"
                      }`}
                    >
                      {image ? (
                        <img
                          src={image}
                          alt=""
                          aria-hidden="true"
                          className={`h-full w-full ${
                            isSvgImageUrl(rawImage ?? "") ? "object-contain p-3" : "object-cover"
                          }`}
                        />
                      ) : (
                        <div
                          className="flex h-full w-full items-center justify-center px-3 text-center text-sm font-semibold text-white"
                          style={{
                            background:
                              "linear-gradient(135deg, var(--color-primary, #1e3a8a), var(--color-accent, #0ea5a5))",
                          }}
                        >
                          {getCategoryLabel(category)}
                        </div>
                      )}
                      {image && (
                        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent" />
                      )}
                      {count > 0 && (
                        <span className="absolute right-2 top-2 rounded-full bg-black/55 px-1.5 py-0.5 text-[10px] font-medium leading-none text-white">
                          {count}
                        </span>
                      )}
                      {image && (
                        <span className="absolute inset-x-2 bottom-2 truncate text-sm font-semibold text-white drop-shadow">
                          {getCategoryLabel(category)}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="flex flex-wrap gap-2">
                {visibleCategories.map((category) => {
                  const isSelected = selectedCategories.includes(category);
                  const count = categoryCounts[category] || 0;
                  const config = categoryConfig[category] || categoryConfig.Fruits;
                  const Icon = config.icon;
                  return (
                    <Button
                      key={category}
                      variant={isSelected ? "default" : "outline"}
                      size="sm"
                      onClick={() => handleSelect(category)}
                      className="rounded-full gap-1.5"
                    >
                      <span
                        className={`flex h-5 w-5 items-center justify-center rounded-full ${
                          isSelected ? "bg-primary-foreground/15" : config.bgColor
                        }`}
                      >
                        <Icon
                          className={`h-3 w-3 ${
                            isSelected ? "text-primary-foreground" : config.color
                          }`}
                        />
                      </span>
                      {getCategoryLabel(category)}
                      <span
                        className={`ml-1 rounded-full px-1.5 text-[10px] ${
                          isSelected
                            ? "bg-primary-foreground/20"
                            : "bg-muted text-muted-foreground"
                        }`}
                      >
                        {count}
                      </span>
                    </Button>
                  );
                })}
              </div>
            )}
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}
