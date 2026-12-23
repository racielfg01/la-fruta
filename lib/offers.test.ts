"use strict";

// lib/offers.test.ts
import { describe, test, expect } from "vitest";
import { readFileSync } from "node:fs";
import {
  countdownParts,
  filterOffersByName,
  isOfferActive,
  offerLineTargets,
  toAdminOffer,
  toIsoOfferDate,
  toPublicOffer,
  toUsdAmount,
  validateOfferInput,
  type OfferType,
} from "./offers";

describe("isOfferActive", () => {
  test("activa y vigente", () => {
    const now = Date.now();
    const future = now + 86400000; // 24h
    const offer = {
      active: true,
      end_date: new Date(future).toISOString(),
    } as const;
    expect(isOfferActive(offer)).toBe(true);
  });

  test("activa pero vencida", () => {
    const now = Date.now();
    const past = now - 86400000; // 24h atrás
    const offer = {
      active: true,
      end_date: new Date(past).toISOString(),
    } as const;
    expect(isOfferActive(offer)).toBe(false);
  });

  test("inactiva", () => {
    const offer = {
      active: false,
      end_date: new Date().toISOString(),
    } as const;
    expect(isOfferActive(offer)).toBe(false);
  });

  test("activa sin fecha límite (infinita)", () => {
    const offer = {
      active: true,
      end_date: "0000-01-01T00:00:00Z",
    } as const;
    expect(isOfferActive(offer)).toBe(true);
  });
});

describe("isOfferActive con instante fijo", () => {
  const NOW = Date.UTC(2026, 10, 10, 12, 0, 0); // 2026-11-10 12:00 UTC

  test("vigente respecto al instante dado", () => {
    const offer = {
      active: true,
      end_date: new Date(NOW + 60_000).toISOString(),
    } as const;
    expect(isOfferActive(offer, NOW)).toBe(true);
  });

  test("vencida respecto al instante dado", () => {
    const offer = {
      active: true,
      end_date: new Date(NOW - 60_000).toISOString(),
    } as const;
    expect(isOfferActive(offer, NOW)).toBe(false);
  });
});

describe("countdownParts", () => {
  const NOW = Date.UTC(2026, 10, 10, 12, 0, 0); // 2026-11-10 12:00 UTC

  function inMs(ms: number): string {
    return new Date(NOW + ms).toISOString();
  }

  test("descompone días, horas, minutos y segundos", () => {
    const restante =
      2 * 86_400_000 + 3 * 3_600_000 + 4 * 60_000 + 5_000;
    expect(countdownParts(inMs(restante), NOW)).toEqual({
      days: 2,
      hours: 3,
      minutes: 4,
      seconds: 5,
    });
  });

  test("vencida muestra ceros", () => {
    expect(countdownParts(inMs(-5_000), NOW)).toEqual({
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
    });
  });

  test("fecha no utilizable devuelve null (oferta sin límite)", () => {
    expect(countdownParts("", NOW)).toBeNull();
    expect(countdownParts("no-es-fecha", NOW)).toBeNull();
    expect(countdownParts("0000-01-01T00:00:00Z", NOW)).toBeNull();
  });

  test("acepta el formato de fecha de PocketBase (espacio en vez de T)", () => {
    expect(countdownParts("2026-11-10 12:01:05.000Z", NOW)).toEqual({
      days: 0,
      hours: 0,
      minutes: 1,
      seconds: 5,
    });
  });
});

describe("offerLineTargets", () => {
  test("identifica productos en combos", () => {
    const offers: { type: OfferType; product_id: string }[] = [
      { type: "combo", product_id: "p1" },
      { type: "combo", product_id: "p2" },
      { type: "product", product_id: "p3" },
    ];
    const ids = offerLineTargets(offers);
    expect(ids).toEqual(["p1", "p2", "p3"]);
  });

  test("ignora productos vacíos", () => {
    const offers: { type: OfferType; product_id: string }[] = [
      { type: "combo", product_id: "" },
      { type: "product", product_id: "p1" },
    ];
    const ids = offerLineTargets(offers);
    expect(ids).toEqual(["p1"]);
  });
});

describe("vencimiento opcional", () => {
  const base = {
    name: "Combo",
    description: "Desc",
    price: "10",
    type: "combo",
    productId: "",
    image: "",
    active: true,
  usdOnly: true,
  };

  test("una fecha vacía no se convierte en un vencimiento inmediato", () => {
    expect(toIsoOfferDate("")).toBe("");
    expect(toIsoOfferDate("   ")).toBe("");
  });

  test("acepta guardar una oferta sin fecha límite", () => {
    expect(validateOfferInput({ ...base, endDate: "" })).toBe(true);
  });

  test("sigue rechazando una fecha mal escrita", () => {
    expect(validateOfferInput({ ...base, endDate: "no es fecha" })).toBe(false);
  });
});

describe("notas solo de administrador", () => {
  const record = {
    id: "o1",
    name: "Combo",
    description: "Desc",
    price: 1000,
    type: "combo",
    product_id: "",
    image: "",
    end_date: "",
    active: true,
    usdOnly: true,
    notes: "Recordatorio interno del equipo",
  };

  test("al normalizar el registro se conservan las notas", () => {
    expect(toAdminOffer(record).notes).toBe("Recordatorio interno del equipo");
  });

  test("la oferta pública no expone las notas", () => {
    expect(toPublicOffer({ ...toAdminOffer(record), notes: "secreto" })).not.toHaveProperty("notes");
  });
});

describe("toPublicOffer", () => {
  test("convierte AdminOffer a PublicOffer", () => {
    const o = {
      id: "o1",
      name: "Combo",
      description: "Desc",
      price: 1000,
      type: "combo",
      product_id: "p1",
      image: "img.jpg",
      end_date: "2026-11-11T00:00:00Z",
      notes: "Nota interna",
      active: true,
      usdOnly: false,
    } as const;
    const p = toPublicOffer(o);
    expect(p).toEqual({
      id: "o1",
      name: "Combo",
      description: "Desc",
      price: 1000,
      currencyCode: undefined,
      type: "combo",
      productId: "p1",
      image: "img.jpg",
      endDate: "2026-11-11T00:00:00Z",
      active: true,
      usdOnly: false,
    });
  });
});

describe("toUsdAmount", () => {
  test("convierte CUP a USD con rate 1", () => {
    expect(toUsdAmount(1000, 1)).toBe(1000);
  });

  test("convierte CUP a USD con rate 2", () => {
    expect(toUsdAmount(1000, 2)).toBe(500);
  });
});
/**
 * Cableado de las ofertas públicas. El repo no tiene DOM en los tests, así
 * que se comprueba el cableado leyendo el fuente: si alguien vuelve a la
 * rejilla o quita el enlace «Ver más», estas pruebas lo detectan.
 */
describe("cableado de las ofertas públicas", () => {
  const section = readFileSync(
    new URL("../components/offers-section.tsx", import.meta.url),
    "utf8"
  );
  const card = readFileSync(
    new URL("../components/offer-card.tsx", import.meta.url),
    "utf8"
  );
  const pagina = readFileSync(
    new URL("../app/ofertas/page.tsx", import.meta.url),
    "utf8"
  );
  const sitemap = readFileSync(
    new URL("../app/sitemap.ts", import.meta.url),
    "utf8"
  );

  test("la sección de la portada es un carrusel horizontal", () => {
    expect(section).toContain("<Carousel");
    expect(section).toContain("<CarouselContent");
    expect(section).toContain("<CarouselItem");
    // Sin carrusel, la rejilla se cuela de nuevo.
    expect(section).not.toContain("lg:grid-cols-3");
  });

  test("el enlace «Ver más» está junto a la paginación, no en cada tarjeta", () => {
    expect(section).toContain('href="/ofertas"');
    expect(section).toContain("Ver más");
    // La tarjeta ya no lleva el enlace: el detalle se abre desde la imagen.
    expect(card).not.toContain('href="/ofertas"');
  });

  test("la imagen de la oferta abre el detalle con la descripción entera", () => {
    expect(card).toContain("<Dialog");
    expect(card).toContain("Ver detalles");
    // El diálogo enseña la descripción sin recortar.
    expect(card).not.toContain("line-clamp-2 text-xs");
  });

  test("la miniatura móvil tiene proporción fija y no recorta la imagen", () => {
    expect(card).toContain("aspect-[4/5] sm:aspect-[16/9]");
    expect(card).toContain("absolute inset-0");
    expect(card).toContain("object-contain");
    expect(card).not.toContain(
      "h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
    );
  });

  test("la página de ofertas existe con metadatos y listado", () => {
    expect(pagina).toContain("export async function generateMetadata");
    expect(pagina).toContain("getPublicOffers");
    expect(pagina).toContain('alternates: { canonical: "/ofertas" }');
  });

  test("la página de ofertas está en el sitemap", () => {
    expect(sitemap).toContain("/ofertas");
  });
});

describe("filterOffersByName", () => {
  const offers = [
    { id: "1", name: "Combo 15", description: "Lomo y hamburguesas" },
    { id: "2", name: "Combo Fin de semana", description: "Pollo" },
    { id: "3", name: "Combo infantil", description: "Malta y galletas" },
  ];

  test("devuelve todas con una búsqueda vacía", () => {
    expect(filterOffersByName(offers, "   ")).toEqual(offers);
  });

  test("filtra por nombre sin distinguir mayúsculas", () => {
    expect(filterOffersByName(offers, "semana").map((o) => o.id)).toEqual([
      "2",
    ]);
    expect(filterOffersByName(offers, "COMBO 15").map((o) => o.id)).toEqual([
      "1",
    ]);
  });

  test("no busca en la descripción", () => {
    expect(filterOffersByName(offers, "pollo")).toEqual([]);
  });

  test("ignora los acentos", () => {
    const acentuadas = [{ id: "4", name: "Cítricos" }];
    expect(filterOffersByName(acentuadas, "citr").map((o) => o.id)).toEqual([
      "4",
    ]);
  });
});
