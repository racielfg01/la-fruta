'use server';

import { getPB, getAllRecords } from '@/lib/pocketbase';
import {
  buildLocationSelectorOptions,
  filterActiveDeliveryZones,
} from '@/lib/location-options';

// ── Provinces / Municipalities ──

async function loadPublicLocations(pb: ReturnType<typeof getPB>) {
  const [provinces, municipalities] = await Promise.all([
    getAllRecords(pb, 'provinces', { sort: 'name' }),
    getAllRecords(pb, 'municipalities', { sort: 'name', expand: 'province' }),
  ]);
  return {
    provinces: provinces.map((p: any) => ({ id: p.id, name: p.name, active: p.active !== false })),
    municipalities: municipalities.map((m: any) => ({
      id: m.id,
      name: m.name,
      active: m.active !== false,
      province: m.expand?.province?.id || m.province || '',
    })),
  };
}

export async function getPublicLocations() {
  try {
    return await loadPublicLocations(getPB());
  } catch (error) {
    console.error('Error fetching locations:', error);
    return { provinces: [], municipalities: [] };
  }
}

// ── Payment methods (public) ──

export interface PublicPaymentMethod {
  id: string;
  name: string;
  type: 'cash' | 'transfer';
  image: string;
  currency: string;
  accountNumber: string;
  accountType: string;
  owner: string;
  requiresReceipt: boolean;
  instructions: string;
  transferLimit: number;
  transferCount: number;
  active: boolean;
  sort: number;
}

export async function getPublicPaymentMethods(): Promise<PublicPaymentMethod[]> {
  try {
    const pb = getPB();
    const rows = await getAllRecords(pb, 'payment_methods', { sort: 'sort,name' });
    return rows.map((m: any) => ({
      id: m.id,
      name: m.name || '',
      type: m.type === 'transfer' ? 'transfer' : 'cash',
      image: m.image || '',
      currency: m.currency || 'USD',
      accountNumber: m.account_number || '',
      accountType: m.account_type || '',
      owner: m.owner || '',
      requiresReceipt: m.requires_receipt === true,
      instructions: m.instructions || '',
      transferLimit: Number(m.transfer_limit) || 0,
      transferCount: Number(m.transfer_count) || 0,
      active: m.active !== false,
      sort: Number(m.sort) || 0,
    }));
  } catch (error) {
    console.error('Error fetching payment methods:', error);
    return [];
  }
}

// ── Settings (public) ──

/** Zonas de envío para el checkout: la colección es de lectura pública. */
export async function getPublicDeliveryZones() {
  try {
    const pb = getPB();
    const [zones, locations] = await Promise.all([
      getAllRecords(pb, 'delivery_zones', { sort: 'name' }),
      loadPublicLocations(pb),
    ]);
    const mapped = zones.map((z: any) => ({
      id: z.id,
      name: z.name || '',
      minDistance: Number(z.min_distance) || 0,
      maxDistance: Number(z.max_distance) || 0,
      price: Number(z.price),
      estimatedTime: z.estimated_time || '',
      active: z.active !== false,
      province: z.province || '',
      municipality: z.municipality || '',
    }));
    return filterActiveDeliveryZones(
      mapped,
      buildLocationSelectorOptions(locations)
    );
  } catch (error) {
    console.error('Error fetching delivery zones:', error);
    return [];
  }
}

export async function getPublicSettings() {
  try {
    const pb = getPB();
    const recs = await getAllRecords(pb, 'settings', {});
    const s = recs[0] || {};
    return {
      storeName: s.store_name || '',
      storeDescription: s.store_description || '',
      logo: s.logo || '',
      shareImage: s.share_image || '',
      theme: s.theme || 'system',
      font: s.font || 'poppins',
      background_color: s.background_color || '',
      primary_color: s.primary_color || '',
      accent_color: s.accent_color || '',
      success_color: s.success_color || '',
      warning_color: s.warning_color || '',
      light_background_color: s.light_background_color || '',
      light_primary_color: s.light_primary_color || '',
      light_accent_color: s.light_accent_color || '',
      light_success_color: s.light_success_color || '',
      light_warning_color: s.light_warning_color || '',
      font_family: s.font_family || '',
      priceMargin: Number(s.price_margin) || 0,
      showPaymentCash: s.payment_cash_enabled !== false,
      showPaymentTransfer: s.payment_transfer_enabled !== false,
      whatsappPhone: s.whatsapp_phone || '',
      freeShippingMin: Number(s.free_shipping_min) || 0,
      storeSchedule: s.store_schedule || 'Lunes a sábado, 8:00 AM - 6:00 PM',
      showHomeBanners: s.show_home_banners !== false,
      categoryCards: s.category_cards === true,
      categoriesNavList: Array.isArray(s.categories_nav_list)
        ? s.categories_nav_list.filter((n: unknown) => typeof n === 'string')
        : [],
    };
  } catch (error) {
    console.error('Error fetching settings:', error);
    return { storeName: '', storeDescription: '', logo: '', shareImage: '', theme: 'system', font: 'poppins', background_color: '', primary_color: '', accent_color: '', success_color: '', warning_color: '', light_background_color: '', light_primary_color: '', light_accent_color: '', light_success_color: '', light_warning_color: '', font_family: '', priceMargin: 0, showPaymentCash: true, showPaymentTransfer: true, whatsappPhone: '', freeShippingMin: 0, storeSchedule: 'Lunes a sábado, 8:00 AM - 6:00 PM', showHomeBanners: true, categoryCards: false, categoriesNavList: [] };
  }
}
// ── Banners (portada) ──

export interface PublicBanner {
  id: string;
  title: string;
  subtitle: string;
  image: string;
  linkType: 'none' | 'product' | 'url';
  productId: string;
  url: string;
}

/** Banners activos, en el orden que fijó el administrador. */
export async function getPublicBanners(): Promise<PublicBanner[]> {
  try {
    const pb = getPB();
    const rows = await getAllRecords(pb, 'banners', {
      filter: 'active = true',
      sort: 'sort,created',
      fields: 'id,title,subtitle,image,link_type,product_id,url',
    });
    return rows.map((b: any) => ({
      id: b.id,
      title: b.title || '',
      subtitle: b.subtitle || '',
      image: b.image || '',
      linkType:
        b.link_type === 'product' || b.link_type === 'url' ? b.link_type : 'none',
      productId: b.product_id || '',
      url: b.url || '',
    }));
  } catch (error) {
    // Colección ausente o sin permisos: la portada se queda como está.
    console.error('Error fetching banners:', error);
    return [];
  }
}

// ── Shared cart helpers ──

export interface PublicCartProduct {
  id: string;
  name: string;
  description: string;
  price: number;
  unit: string;
  image: string;
  category: string;
  origin: string;
  stock: number;
  inStock: boolean;
  visible: boolean;
  priceMargin?: number | null;
}

/** Productos públicos por id (para reconstruir un carrito compartido). */
export async function getPublicProductsByIds(ids: string[]): Promise<PublicCartProduct[]> {
  const clean = Array.from(new Set(ids.filter((id) => typeof id === 'string' && id.trim()))).slice(0, 50);
  if (clean.length === 0) return [];
  try {
    const pb = getPB();
    const filter = clean.map((id) => `id="${id.replace(/"/g, '')}"`).join(' || ');
    const rows = await getAllRecords(pb, 'products', {
      filter: `(${filter}) && visible = true`,
      fields: 'id,name,description,price,unit,image,category,origin,stock,in_stock,visible,price_margin,expand.category',
      expand: 'category',
    });
    return rows.map((p: any) => ({
      id: p.id,
      name: p.name || '',
      description: p.description || '',
      price: Number(p.price) || 0,
      unit: p.unit || 'c/u',
      image: p.image || '',
      category: p.expand?.category?.name || p.category || '',
      origin: p.origin || '',
      stock: Number(p.stock) || 0,
      inStock: p.in_stock !== false && (Number(p.stock) || 0) > 0,
      visible: p.visible !== false,
      priceMargin: p.price_margin != null && p.price_margin !== '' ? Number(p.price_margin) : null,
    }));
  } catch (error) {
    console.error('Error fetching shared cart products:', error);
    return [];
  }
}

export interface PublicCartOffer {
  id: string;
  name: string;
  description: string;
  price: number;
  currencyCode: string;
  type: 'product' | 'combo';
  productId: string;
  image: string;
  endDate: string;
  usdOnly: boolean;
}

/** Ofertas activas por id (para reconstruir un carrito compartido). */
export async function getPublicOffersByIds(ids: string[]): Promise<PublicCartOffer[]> {
  const clean = Array.from(new Set(ids.filter((id) => typeof id === 'string' && id.trim()))).slice(0, 50);
  if (clean.length === 0) return [];
  try {
    const pb = getPB();
    const filter = clean.map((id) => `id="${id.replace(/"/g, '')}"`).join(' || ');
    const rows = await getAllRecords(pb, 'offers', {
      filter: `(${filter}) && active = true`,
      fields: 'id,name,description,price,type,product_id,image,end_date,active,usd_only',
    });
    const now = Date.now();
    return rows
      .map((r: any) => ({
        id: r.id,
        name: r.name || '',
        description: r.description || '',
        price: Number(r.price) || 0,
        currencyCode: 'CUP',
        type: (r.type === 'combo' ? 'combo' : 'product') as 'product' | 'combo',
        productId: r.product_id || '',
        image: r.image || '',
        endDate: r.end_date || '',
        usdOnly: r.usd_only === true,
        active: r.active !== false,
      }))
      .filter((o: any) => {
        if (!o.active) return false;
        if (!o.endDate) return true;
        const tms = new Date(o.endDate).getTime();
        return Number.isFinite(tms) ? tms > now : true;
      })
      .map(({ active: _a, ...o }: any) => o);
  } catch (error) {
    console.error('Error fetching shared cart offers:', error);
    return [];
  }
}
