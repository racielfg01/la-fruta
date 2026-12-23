"use client";

import { useEffect, useState, type ReactNode } from "react";
import type { Banner } from "@/components/banner-carousel";
import { Onboarding } from "@/components/onboarding";
import { StoreView } from "@/components/store-view";
import { Product, useCartStore } from "@/lib/store";
import type { PublicOffer } from "@/lib/offers";
import type { PublicStory } from "@/lib/stories";

interface HomeExperienceProps {
  products: Product[];
  categories: string[];
  categoryIcons?: Record<string, string>;
  categoryImages?: Record<string, string>;
  /** Menú de categorías como tarjetas con imagen. */
  categoryCards?: boolean;
  /** Categorías elegidas para el menú, en orden (vacío = todas). */
  categoriesNavList?: string[];
  banners: Banner[];
  offers: PublicOffer[];
  stories: PublicStory[];
  showHomeBanners?: boolean;
  children?: ReactNode;
}

/**
 * La tienda se renderiza siempre (también en el HTML que lee Google) y la
 * bienvenida de primera visita se monta encima, en lugar de sustituirla.
 */
export function HomeExperience({
  products,
  categories,
  categoryIcons,
  categoryImages,
  categoryCards = false,
  categoriesNavList,
  banners,
  offers,
  stories,
  showHomeBanners = true,
  children,
}: HomeExperienceProps) {
  const [mounted, setMounted] = useState(false);
  const onboardingComplete = useCartStore((state) => state.onboardingComplete);
  const setOnboardingComplete = useCartStore(
    (state) => state.setOnboardingComplete
  );

  useEffect(() => {
    setMounted(true);
  }, []);

  // Se renderiza también antes de hidratar: así su imagen está en el HTML y
  // el navegador la descubre al parsear, sin esperar al efecto de `mounted`.
  // El script de layout + CSS la ocultan antes del pintado si ya se completó.
  const showOnboarding = !mounted || !onboardingComplete;

  return (
    <>
      <StoreView
        initialProducts={products}
        initialCategories={categories}
        initialCategoryIcons={categoryIcons}
        initialCategoryImages={categoryImages}
        categoryCards={categoryCards}
        categoriesNavList={categoriesNavList}
        initialBanners={banners}
        initialOffers={offers}
        initialStories={stories}
        showHomeBanners={showHomeBanners}
        locationPromptEnabled={onboardingComplete}
      >
        {children}
      </StoreView>
      {showOnboarding && (
        <Onboarding onComplete={() => setOnboardingComplete(true)} />
      )}
    </>
  );
}
