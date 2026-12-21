import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Header } from "@/components/header";
import { SiteFooter } from "@/components/site-footer";
import { OffersList } from "@/components/offers-list";
import { getPublicOffers } from "@/app/actions/public-offers";
import { getPublicSettings } from "@/app/actions/public";
import { shareImages } from "@/lib/seo";

/**
 * Las ofertas cambian seguido (se vencen y se crean): la página se rehace
 * cada minuto, como la portada.
 */
export const revalidate = 60;

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getPublicSettings();

  return {
    title: "Ofertas",
    description:
      "Todas las ofertas de MercaToma: rebajas y combos con precio final y fecha de vencimiento. Mientras dure la oferta, el precio es el que ves.",
    alternates: { canonical: "/ofertas" },
    openGraph: {
      url: "/ofertas",
      title: "Ofertas | MercaToma",
      description:
        "Rebajas y combos con precio final y fecha de vencimiento. Mientras dure la oferta, el precio es el que ves.",
      images: shareImages(settings.shareImage),
    },
  };
}

/**
 * Listado público de todas las ofertas vigentes. El detalle completo de cada
 * oferta se abre desde la tarjeta.
 */
export default async function OffersPage() {
  const result = await getPublicOffers();
  const offers = result.success ? result.data : [];

  return (
    <>
      <Header />
      <main className="min-h-screen bg-background pb-24 md:pb-8">
        <div className="container mx-auto px-4 py-8 sm:px-6 lg:px-8">
          <div className="mb-6">
            <Link
              href="/"
              className="mb-4 inline-flex items-center gap-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background rounded-sm"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Volver al inicio
            </Link>
            <h1 className="font-[family-name:var(--font-playfair)] text-2xl font-bold text-foreground sm:text-3xl">
              Ofertas
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Rebajas y combos con precio final. El precio es el que ves hasta
              que vence la oferta.
            </p>
          </div>
          <OffersList offers={offers} />
        </div>
      </main>
      <SiteFooter />
    </>
  );
}