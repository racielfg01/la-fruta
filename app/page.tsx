import type { Metadata } from 'next'
import Link from 'next/link'
import { ChevronDown } from 'lucide-react'
import { getPublicBanners, getPublicSettings } from '@/app/actions/public'
import { getPublicProducts } from '@/app/actions/public-products'
import { getPublicOffers } from '@/app/actions/public-offers'
import { getPublicStories } from '@/app/actions/public-stories'
import { HomeExperience } from '@/components/home-experience'
import type { Product } from '@/lib/store'
import {
  HOME_TITLE,
  SITE_DESCRIPTION,
  SITE_NAME,
  SITE_URL,
  WHATSAPP_PHONE,
  absoluteUrl,
  jsonLd,
  shareImages,
} from '@/lib/seo'
import {
  categorySlug,
  faqItems,
  faqPageSchema,
  localBusinessSchema,
} from '@/lib/seo-content'
import { categoryIcon } from '@/lib/category-icons'

/** El catálogo se refresca solo: una portada cacheada un minuto sigue siendo barata. */
export const revalidate = 60

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getPublicSettings()

  return {
    alternates: { canonical: `${SITE_URL}/` },
    openGraph: {
      type: 'website',
      locale: 'es_CU',
      siteName: SITE_NAME,
      url: '/',
      title: HOME_TITLE,
      description: SITE_DESCRIPTION,
      images: shareImages(settings.shareImage),
    },
    twitter: {
      card: 'summary_large_image',
      title: HOME_TITLE,
      description: SITE_DESCRIPTION,
      images: shareImages(settings.shareImage).map((image) => image.url),
    },
  }
}

export default async function HomePage() {
  const [{ products, categories, categoryIcons, categoryImages }, banners, settings, offersResult, stories] = await Promise.all([
    getPublicProducts(),
    getPublicBanners(),
    getPublicSettings(),
    getPublicOffers(),
    getPublicStories(),
  ])
  const offers = offersResult.success ? offersResult.data : []
  const showHomeBanners = settings.showHomeBanners !== false
  const visibleBanners = showHomeBanners ? banners : []
  const categoryCards = settings.categoryCards === true
  const categoriesNavList = settings.categoriesNavList ?? []

  const storeName = settings.storeName || SITE_NAME
  const phone = settings.whatsappPhone || WHATSAPP_PHONE

  const organization = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: storeName,
    url: SITE_URL,
    logo: absoluteUrl('/icon-512x512.png'),
    description: SITE_DESCRIPTION,
    areaServed: {
      '@type': 'AdministrativeArea',
      name: 'Santiago de Cuba',
    },
    contactPoint: {
      '@type': 'ContactPoint',
      telephone: `+${phone}`,
      contactType: 'customer service',
      areaServed: 'CU',
      availableLanguage: ['es'],
    },
  }

  const website = {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: storeName,
    url: SITE_URL,
    inLanguage: 'es',
    publisher: {
      '@type': 'Organization',
      name: storeName,
    },
  }

  const faqs = faqItems(settings)

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: jsonLd([
            organization,
            website,
            localBusinessSchema(settings),
            faqPageSchema(faqs),
          ]),
        }}
      />
      <HomeExperience
        products={products as unknown as Product[]}
        categories={categories}
        categoryIcons={categoryIcons}
        categoryImages={categoryImages}
        categoryCards={categoryCards}
        categoriesNavList={categoriesNavList}
        banners={visibleBanners}
        offers={offers}
        stories={stories}
        showHomeBanners={showHomeBanners}
      >
        {/* Texto y enlaces en el HTML del servidor: da a Google y a los agentes
            algo que citar, y a la gente una forma de explorar por categoría.
            Va aquí para quedar encima del footer de la tienda. */}
        <section className="mx-auto w-full max-w-5xl px-5 pb-16 pt-12">
          <h2 className="font-[family-name:var(--font-playfair)] text-2xl font-bold text-foreground">
            Productos agrícolas frescos en Santiago de Cuba
          </h2>
          <p className="mt-3 max-w-3xl text-sm leading-relaxed text-muted-foreground">
            En {storeName} compras frutas, viandas y alimentos del campo, bien
            pesados y llevados hasta tu casa. Elige tu zona de entrega para ver
            el stock disponible y paga en efectivo al recibir o por transferencia.
          </p>

          {categories.length > 0 && (
            <nav aria-label="Categorías de productos" className="mt-6">
              <h3 className="text-sm font-semibold text-foreground">Compra por categoría</h3>
              <ul className="mt-3 flex flex-wrap gap-2">
                {(categories as string[]).map((category: string) => (
                  <li key={category}>
                    <Link
                      href={`/categoria/${categorySlug(category)}`}
                      className="inline-flex items-center gap-1.5 rounded-full border border-border bg-muted/40 px-3 py-1.5 text-sm text-foreground hover:bg-muted"
                    >
                      {(() => {
                        const icon = categoryIcon(category, categoryIcons);
                        return icon ? (
                          <img src={icon} alt="" aria-hidden="true" className="h-5 w-5 shrink-0 object-contain" />
                        ) : null;
                      })()}
                      {category}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          )}

          <h3 className="mt-10 text-lg font-bold text-foreground">Preguntas frecuentes</h3>
          <div className="mt-3 grid max-w-3xl gap-2">
            {faqs.map((faq) => (
              <details
                key={faq.question}
                name="home-faq"
                className="group rounded-lg border border-border bg-muted/20 px-4 py-3 open:bg-muted/40"
              >
                <summary className="flex cursor-pointer list-none items-start justify-between gap-4 rounded-sm text-sm font-semibold text-foreground marker:content-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
                  {faq.question}
                  <ChevronDown
                    aria-hidden="true"
                    className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180"
                  />
                </summary>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{faq.answer}</p>
              </details>
            ))}
          </div>
        </section>
      </HomeExperience>
    </>
  )
}
