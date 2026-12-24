'use server';

import { revalidatePath } from 'next/cache';
import { requirePermission } from '@/lib/admin-auth';
import { getAdminPB, getTokenPB, getAllRecords, sanitize } from '@/lib/pocketbase';
import type PocketBase from 'pocketbase';

async function getDataPB(token: string): Promise<PocketBase> {
  try {
    return await getAdminPB();
  } catch {
    return getTokenPB(token);
  }
}

// ── Provinces ──

export async function getProvincesAction(token: string) {
  await requirePermission(token, 'settings');
  const pb = await getDataPB(token);
  const rows = await getAllRecords(pb, 'provinces', { sort: 'name' });
  return rows.map((p: any) => ({ id: p.id, name: p.name, active: p.active !== false }));
}

export async function createProvinceAction(name: string, token: string) {
  if (!name?.trim()) throw new Error('El nombre de la provincia es requerido');
  await requirePermission(token, 'settings');
  const pb = await getDataPB(token);
  const rec = await pb.collection('provinces').create({ name: name.trim(), active: true });
  return { id: rec.id, name: rec.name, active: true };
}

export async function updateProvinceAction(id: string, name: string, token: string) {
  if (!id) throw new Error('ID de provincia requerido');
  if (!name?.trim()) throw new Error('El nombre de la provincia es requerido');
  await requirePermission(token, 'settings');
  const pb = await getDataPB(token);
  return pb.collection('provinces').update(id, { name: name.trim() });
}

export async function toggleProvinceAction(id: string, active: boolean, token: string) {
  if (!id) throw new Error('ID de provincia requerido');
  await requirePermission(token, 'settings');
  const pb = await getDataPB(token);
  await pb.collection('provinces').update(id, { active });
  const muns = await getAllRecords(pb, 'municipalities', { filter: `province = "${sanitize(id)}"` });
  await Promise.all(muns.map((m: any) => pb.collection('municipalities').update(m.id, { active })));
}

export async function deleteProvinceAction(id: string, token: string) {
  if (!id) throw new Error('ID de provincia requerido');
  await requirePermission(token, 'settings');
  const pb = await getDataPB(token);
  return pb.collection('provinces').delete(id);
}

// ── Municipalities ──

export async function getMunicipalitiesAction(token: string) {
  await requirePermission(token, 'settings');
  const pb = await getDataPB(token);
  const rows = await getAllRecords(pb, 'municipalities', { sort: 'name', expand: 'province' });
  return rows.map((m: any) => ({
    id: m.id,
    name: m.name,
    province: m.expand?.province?.id || m.province || '',
    active: m.active !== false,
  }));
}

export async function createMunicipalityAction(data: { name: string; province: string }, token: string) {
  if (!data.name?.trim()) throw new Error('El nombre del municipio es requerido');
  await requirePermission(token, 'settings');
  const pb = await getDataPB(token);
  const rec = await pb.collection('municipalities').create({ name: data.name.trim(), province: data.province || '', active: true });
  return { id: rec.id, name: rec.name, province: data.province, active: true };
}

export async function updateMunicipalityAction(id: string, data: { name: string; province: string }, token: string) {
  if (!id) throw new Error('ID de municipio requerido');
  if (!data.name?.trim()) throw new Error('El nombre del municipio es requerido');
  await requirePermission(token, 'settings');
  const pb = await getDataPB(token);
  return pb.collection('municipalities').update(id, { name: data.name.trim(), province: data.province || '' });
}

export async function toggleMunicipalityAction(id: string, active: boolean, token: string) {
  if (!id) throw new Error('ID de municipio requerido');
  await requirePermission(token, 'settings');
  const pb = await getDataPB(token);
  return pb.collection('municipalities').update(id, { active });
}

export async function deleteMunicipalityAction(id: string, token: string) {
  if (!id) throw new Error('ID de municipio requerido');
  await requirePermission(token, 'settings');
  const pb = await getDataPB(token);
  return pb.collection('municipalities').delete(id);
}

// ── Countries ──

export async function getCountriesAction(token: string) {
  await requirePermission(token, 'settings');
  const pb = await getDataPB(token);
  const rows = await getAllRecords(pb, 'countries', { sort: 'name' });
  return rows.map((c: any) => ({
    id: c.id,
    name: c.name,
    emoji: c.emoji || '',
    active: c.active !== false,
  }));
}

export async function createCountryAction(data: { name: string; emoji?: string; active?: boolean }, token: string) {
  await requirePermission(token, 'settings');
  const pb = await getDataPB(token);
  const rec = await pb.collection('countries').create({
    name: data.name,
    emoji: data.emoji || '',
    active: data.active !== false,
  });
  return { id: rec.id, name: rec.name, emoji: rec.emoji || '', active: rec.active !== false };
}

export async function updateCountryAction(id: string, data: { name?: string; emoji?: string; active?: boolean }, token: string) {
  await requirePermission(token, 'settings');
  const pb = await getDataPB(token);
  return pb.collection('countries').update(id, data);
}

export async function deleteCountryAction(id: string, token: string) {
  await requirePermission(token, 'settings');
  const pb = await getDataPB(token);
  return pb.collection('countries').delete(id);
}

// ── Units (unidades de venta de los productos) ──

export interface UnitRow {
  id: string;
  name: string;
  active: boolean;
  productsCount: number;
}

export async function getUnitsAction(token: string): Promise<UnitRow[]> {
  await requirePermission(token, 'settings');
  const pb = await getDataPB(token);
  const rows = await getAllRecords(pb, 'units', { sort: 'name' });
  const products = await pb.collection('products').getFullList<{ unit?: string }>({ fields: 'unit' });
  const counts = new Map<string, number>();
  for (const p of products) {
    const unit = (p.unit || '').trim();
    if (!unit) continue;
    counts.set(unit, (counts.get(unit) || 0) + 1);
  }
  return rows.map((u: any) => ({
    id: u.id,
    name: u.name,
    active: u.active !== false,
    productsCount: counts.get(u.name) || 0,
  }));
}

export async function createUnitAction(data: { name: string; active?: boolean }, token: string) {
  await requirePermission(token, 'settings');
  const pb = await getDataPB(token);
  const name = (data.name || '').trim();
  if (!name) throw new Error('El nombre de la unidad es obligatorio');
  const dup = await getAllRecords(pb, 'units', { filter: `name = "${sanitize(name)}"` });
  if (dup.length > 0) throw new Error('Ya existe una unidad con ese nombre');
  const rec = await pb.collection('units').create({ name, active: data.active !== false });
  return { id: rec.id, name: rec.name, active: rec.active !== false, productsCount: 0 };
}

export async function updateUnitAction(
  id: string,
  data: { name?: string; active?: boolean },
  token: string
) {
  await requirePermission(token, 'settings');
  const pb = await getDataPB(token);
  const before = await getAllRecords(pb, 'units', { filter: `id = "${sanitize(id)}"` });
  if (before.length === 0) throw new Error('Unidad no encontrada');
  const previous = before[0];
  const payload: Record<string, unknown> = {};
  const name = data.name?.trim();
  if (name) {
    if (name !== previous.name) {
      const dup = await getAllRecords(pb, 'units', { filter: `name = "${sanitize(name)}"` });
      if (dup.length > 0) throw new Error('Ya existe una unidad con ese nombre');
      payload.name = name;
    }
  }
  if (data.active !== undefined) payload.active = data.active;
  const rec = await pb.collection('units').update(id, payload);
  // Si se renombró, los productos que usaban el nombre anterior pasan al nuevo:
  // si no, quedarían con una unidad que ya no existe en la lista.
  if (payload.name) {
    const products = await pb.collection('products').getFullList({
      filter: `unit = "${sanitize(previous.name)}"`,
    });
    for (const product of products) {
      await pb.collection('products').update(product.id, { unit: payload.name });
    }
  }
  return { id: rec.id, name: rec.name, active: rec.active !== false };
}

export async function deleteUnitAction(id: string, token: string) {
  await requirePermission(token, 'settings');
  const pb = await getDataPB(token);
  return pb.collection('units').delete(id);
}

// ── Roles ──

export async function getRolesAction(token: string) {
  await requirePermission(token, 'settings');
  const pb = await getDataPB(token);
  return getAllRecords(pb, 'roles', { sort: 'name' });
}

export async function createRoleAction(data: { name: string; description?: string; permissions?: import("@/lib/permissions").RolePermissions }, token: string) {
  await requirePermission(token, 'settings');
  const pb = await getDataPB(token);
  const rec = await pb.collection('roles').create({
    name: data.name,
    description: data.description || '',
    permissions: data.permissions ? JSON.stringify(data.permissions) : '',
  });
  return rec;
}

export async function updateRoleAction(id: string, data: { name: string; description?: string; permissions?: import("@/lib/permissions").RolePermissions }, token: string) {
  await requirePermission(token, 'settings');
  const pb = await getDataPB(token);
  return pb.collection('roles').update(id, {
    name: data.name,
    description: data.description || '',
    permissions: data.permissions ? JSON.stringify(data.permissions) : '',
  });
}

export async function deleteRoleAction(id: string, token: string) {
  await requirePermission(token, 'settings');
  const pb = await getDataPB(token);
  return pb.collection('roles').delete(id);
}

// ── Payment methods ──

export interface PaymentMethodRow {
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

function mapPaymentMethod(m: any): PaymentMethodRow {
  return {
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
  };
}

export async function getPaymentMethodsAction(token: string): Promise<PaymentMethodRow[]> {
  await requirePermission(token, 'settings');
  const pb = await getDataPB(token);
  const rows = await getAllRecords(pb, 'payment_methods', { sort: 'sort,name' });
  return rows.map(mapPaymentMethod);
}

export async function createPaymentMethodAction(data: Partial<PaymentMethodRow>, token: string) {
  await requirePermission(token, 'settings');
  const name = (data.name || '').trim();
  if (!name) throw new Error('El nombre del método es requerido');
  const currency = (data.currency || '').trim() || 'USD';
  const pb = await getDataPB(token);
  const rec = await pb.collection('payment_methods').create({
    name,
    type: data.type === 'transfer' ? 'transfer' : 'cash',
    image: (data.image || '').trim(),
    currency,
    account_number: (data.accountNumber || '').trim(),
    account_type: (data.accountType || '').trim(),
    owner: (data.owner || '').trim(),
    requires_receipt: data.requiresReceipt === true,
    instructions: (data.instructions || '').trim(),
    transfer_limit: Math.max(0, Number(data.transferLimit) || 0),
    transfer_count: Math.max(0, Number(data.transferCount) || 0),
    active: data.active !== false,
    sort: Number(data.sort) || 0,
  });
  return mapPaymentMethod(rec);
}

export async function updatePaymentMethodAction(id: string, data: Partial<PaymentMethodRow>, token: string) {
  if (!id) throw new Error('ID de método requerido');
  await requirePermission(token, 'settings');
  const pb = await getDataPB(token);
  const body: Record<string, unknown> = {};
  if (data.name !== undefined) {
    const name = data.name.trim();
    if (!name) throw new Error('El nombre del método es requerido');
    body.name = name;
  }
  if (data.type !== undefined) body.type = data.type === 'transfer' ? 'transfer' : 'cash';
  if (data.image !== undefined) body.image = data.image.trim();
  if (data.currency !== undefined) body.currency = data.currency.trim() || 'USD';
  if (data.accountNumber !== undefined) body.account_number = data.accountNumber.trim();
  if (data.accountType !== undefined) body.account_type = data.accountType.trim();
  if (data.owner !== undefined) body.owner = data.owner.trim();
  if (data.requiresReceipt !== undefined) body.requires_receipt = data.requiresReceipt === true;
  if (data.instructions !== undefined) body.instructions = data.instructions.trim();
  if (data.transferLimit !== undefined) body.transfer_limit = Math.max(0, Number(data.transferLimit) || 0);
  if (data.transferCount !== undefined) body.transfer_count = Math.max(0, Number(data.transferCount) || 0);
  if (data.active !== undefined) body.active = data.active === true;
  if (data.sort !== undefined) body.sort = Number(data.sort) || 0;
  const rec = await pb.collection('payment_methods').update(id, body);
  return mapPaymentMethod(rec);
}

export async function deletePaymentMethodAction(id: string, token: string) {
  if (!id) throw new Error('ID de método requerido');
  await requirePermission(token, 'settings');
  const pb = await getDataPB(token);
  await pb.collection('payment_methods').delete(id);
  return true;
}

// ── Settings ──

const EMPTY_SETTINGS = {
  storeName: '',
  storeDescription: '',
  logo: '',
  shareImage: '',
  theme: 'system',
  font: 'poppins',
  background_color: '#0D1b2a',
  primary_color: '#1e3a8a',
  accent_color: '#0ea5a5',
  success_color: '#22c55e',
  warning_color: '#Facc15',
  light_background_color: '#f4f7fb',
  light_primary_color: '#1e3a8a',
  light_accent_color: '#0ea5a5',
  light_success_color: '#16a34a',
  light_warning_color: '#d97706',
  font_family: 'Manrope, sans-serif',
  priceMargin: 0,
  showPaymentCash: true,
  showPaymentTransfer: true,
  whatsappPhone: '',
  freeShippingMin: 0,
  storeSchedule: 'Lunes a sábado, 8:00 AM - 6:00 PM',
  showHomeBanners: true,
  categoryCards: false,
  categoriesNavList: [] as string[],
};

export async function getSettingsAction(token: string) {
  await requirePermission(token, 'settings');
  const pb = await getDataPB(token);
  const recs = await getAllRecords(pb, 'settings', {});
  const s = recs[0] || {};
  return {
    storeName: s.store_name || '',
    storeDescription: s.store_description || '',
    logo: s.logo || '',
    shareImage: s.share_image || '',
    theme: s.theme || 'system',
    font: s.font || 'poppins',
    background_color: s.background_color || EMPTY_SETTINGS.background_color,
    primary_color: s.primary_color || EMPTY_SETTINGS.primary_color,
    accent_color: s.accent_color || EMPTY_SETTINGS.accent_color,
    success_color: s.success_color || EMPTY_SETTINGS.success_color,
    warning_color: s.warning_color || EMPTY_SETTINGS.warning_color,
    light_background_color: s.light_background_color || EMPTY_SETTINGS.light_background_color,
    light_primary_color: s.light_primary_color || EMPTY_SETTINGS.light_primary_color,
    light_accent_color: s.light_accent_color || EMPTY_SETTINGS.light_accent_color,
    light_success_color: s.light_success_color || EMPTY_SETTINGS.light_success_color,
    light_warning_color: s.light_warning_color || EMPTY_SETTINGS.light_warning_color,
    font_family: s.font_family || EMPTY_SETTINGS.font_family,
    priceMargin: Number(s.price_margin) || 0,
    showPaymentCash: s.payment_cash_enabled !== false,
    showPaymentTransfer: s.payment_transfer_enabled !== false,
    whatsappPhone: s.whatsapp_phone || '',
    freeShippingMin: Number(s.free_shipping_min) || 0,
    storeSchedule: s.store_schedule || EMPTY_SETTINGS.storeSchedule,
    showHomeBanners: s.show_home_banners !== false,
    categoryCards: s.category_cards === true,
    categoriesNavList: Array.isArray(s.categories_nav_list)
      ? (s.categories_nav_list as unknown[]).filter((n): n is string => typeof n === 'string')
      : [],
  };
}

export async function updateSettingsAction(data: Partial<typeof EMPTY_SETTINGS>, token: string) {
  await requirePermission(token, 'settings');
  const pb = await getDataPB(token);
  const recs = await getAllRecords(pb, 'settings', {});
  const body: any = {
    store_name: data.storeName,
    store_description: data.storeDescription,
    logo: data.logo,
    // La imagen al compartir solo se toca si el llamador la envía.
    ...(data.shareImage !== undefined ? { share_image: data.shareImage } : {}),
    theme: data.theme,
    font: data.font,
    background_color: data.background_color,
    primary_color: data.primary_color,
    accent_color: data.accent_color,
    success_color: data.success_color,
    warning_color: data.warning_color,
    light_background_color: data.light_background_color,
    light_primary_color: data.light_primary_color,
    light_accent_color: data.light_accent_color,
    light_success_color: data.light_success_color,
    light_warning_color: data.light_warning_color,
    font_family: data.font_family,
    whatsapp_phone: data.whatsappPhone ?? '',
  };
  if (data.storeSchedule !== undefined) {
    body.store_schedule = data.storeSchedule;
  }
  // El margen solo se toca si el llamador lo envía (evita borrarlo al
  // guardar desde otra pestaña que no lo incluye).
  if (data.priceMargin !== undefined) {
    body.price_margin = Number(data.priceMargin) || 0;
  }
  if ((data as any).freeShippingMin !== undefined) {
    body.free_shipping_min = Math.max(0, Number((data as any).freeShippingMin) || 0);
  }
  // Métodos de pago: solo si el llamador los envía.
  if (data.showPaymentCash !== undefined) {
    body.payment_cash_enabled = data.showPaymentCash === true;
  }
  if (data.showPaymentTransfer !== undefined) {
    body.payment_transfer_enabled = data.showPaymentTransfer === true;
  }
  if (data.showHomeBanners !== undefined) {
    body.show_home_banners = data.showHomeBanners === true;
  }
  if (data.categoryCards !== undefined) {
    body.category_cards = data.categoryCards === true;
  }
  if (data.categoriesNavList !== undefined) {
    body.categories_nav_list = Array.isArray(data.categoriesNavList)
      ? data.categoriesNavList.filter((n) => typeof n === 'string' && n.trim())
      : [];
  }
  if (recs[0]) {
    const updated = await pb.collection('settings').update(recs[0].id, body);
    // La portada guarda los ajustes en caché: que se vea el cambio al momento.
    try {
      revalidatePath('/');
    } catch {
      // Fuera de una petición (pruebas unitarias) no hay caché que invalidar.
    }
    return updated;
  }
  const created = await pb.collection('settings').create(body);
  try {
    revalidatePath('/');
  } catch {
    // Fuera de una petición (pruebas unitarias) no hay caché que invalidar.
  }
  return created;
}
// ── Banners (franjas de la portada) ──

export type BannerLinkType = 'none' | 'product' | 'url';

export interface BannerRow {
  id: string;
  title: string;
  subtitle: string;
  image: string;
  linkType: BannerLinkType;
  productId: string;
  url: string;
  active: boolean;
  sort: number;
}

export interface BannerInput {
  title?: string;
  subtitle?: string;
  image?: string;
  linkType?: BannerLinkType;
  productId?: string;
  url?: string;
  active?: boolean;
  sort?: number;
}

/** Solo rutas internas o http(s): evita `javascript:` y similares en el href. */
function safeBannerUrl(raw: string): string {
  const url = raw.trim();
  if (!url) return '';
  if (url.startsWith('/')) return url;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:' ? url : '';
  } catch {
    return '';
  }
}

function mapBanner(b: any): BannerRow {
  const linkType: BannerLinkType =
    b.link_type === 'product' || b.link_type === 'url' ? b.link_type : 'none';
  return {
    id: b.id,
    title: b.title || '',
    subtitle: b.subtitle || '',
    image: b.image || '',
    linkType,
    productId: b.product_id || '',
    url: b.url || '',
    active: b.active !== false,
    sort: Number(b.sort) || 0,
  };
}

/** Valida el destino según el tipo y devuelve solo los campos de enlace. */
function bannerLinkFields(data: BannerInput) {
  const linkType: BannerLinkType = data.linkType || 'none';
  if (linkType === 'product') {
    const productId = (data.productId || '').trim();
    if (!productId) throw new Error('Elige el producto al que lleva el banner');
    return { link_type: linkType, product_id: productId, url: '' };
  }
  if (linkType === 'url') {
    const url = safeBannerUrl(data.url || '');
    if (!url) throw new Error('La URL debe empezar por http(s):// o por /');
    return { link_type: linkType, product_id: '', url };
  }
  return { link_type: 'none', product_id: '', url: '' };
}

export async function getBannersAction(token: string): Promise<BannerRow[]> {
  await requirePermission(token, 'settings');
  const pb = await getDataPB(token);
  const rows = await getAllRecords(pb, 'banners', { sort: 'sort,created' });
  return rows.map(mapBanner);
}

export async function createBannerAction(data: BannerInput, token: string) {
  await requirePermission(token, 'settings');
  const pb = await getDataPB(token);
  const rec = await pb.collection('banners').create({
    title: (data.title || '').trim(),
    subtitle: (data.subtitle || '').trim(),
    image: (data.image || '').trim(),
    active: data.active !== false,
    sort: Number(data.sort) || 0,
    ...bannerLinkFields(data),
  });
  return mapBanner(rec);
}

export async function updateBannerAction(id: string, data: BannerInput, token: string) {
  if (!id) throw new Error('ID de banner requerido');
  await requirePermission(token, 'settings');
  const pb = await getDataPB(token);
  const body: Record<string, unknown> = {};
  if (data.title !== undefined) body.title = data.title.trim();
  if (data.subtitle !== undefined) body.subtitle = data.subtitle.trim();
  if (data.image !== undefined) body.image = data.image.trim();
  if (data.active !== undefined) body.active = data.active === true;
  if (data.sort !== undefined) body.sort = Number(data.sort) || 0;
  if (data.linkType !== undefined) Object.assign(body, bannerLinkFields(data));
  const rec = await pb.collection('banners').update(id, body);
  return mapBanner(rec);
}

export async function deleteBannerAction(id: string, token: string) {
  if (!id) throw new Error('ID de banner requerido');
  await requirePermission(token, 'settings');
  const pb = await getDataPB(token);
  await pb.collection('banners').delete(id);
  return true;
}

// ── Stories (historias de la portada) ──

export type StoryLinkType = 'none' | 'product' | 'offer';

export interface StoryRow {
  id: string;
  name: string;
  image: string;
  duration: number;
  linkType: StoryLinkType;
  productId: string;
  offerId: string;
  active: boolean;
  sort: number;
}

export interface StoryInput {
  name?: string;
  image?: string;
  duration?: number;
  linkType?: StoryLinkType;
  productId?: string;
  offerId?: string;
  active?: boolean;
  sort?: number;
}

function mapStory(s: any): StoryRow {
  const linkType: StoryLinkType =
    s.link_type === 'product' || s.link_type === 'offer' ? s.link_type : 'none';
  const durationNum = Math.trunc(Number(s.duration));
  return {
    id: s.id,
    name: s.name || '',
    image: s.image || '',
    duration: Number.isFinite(durationNum) && durationNum >= 1 ? durationNum : 5,
    linkType,
    productId: s.product_id || '',
    offerId: s.offer_id || '',
    active: s.active !== false,
    sort: Number(s.sort) || 0,
  };
}

function storyLinkFields(data: StoryInput) {
  const linkType: StoryLinkType = data.linkType || 'none';
  if (linkType === 'product') {
    const productId = (data.productId || '').trim();
    if (!productId) throw new Error('Elige el producto al que lleva la historia');
    return { link_type: 'product' as const, product_id: productId, offer_id: '' };
  }
  if (linkType === 'offer') {
    const offerId = (data.offerId || '').trim();
    if (!offerId) throw new Error('Elige la oferta a la que lleva la historia');
    return { link_type: 'offer' as const, product_id: '', offer_id: offerId };
  }
  return { link_type: 'none' as const, product_id: '', offer_id: '' };
}

function validateStoryWriteInput(data: StoryInput) {
  const name = (data.name || '').trim();
  if (!name) throw new Error('El nombre de la historia es requerido');
  const image = (data.image || '').trim();
  if (!image) throw new Error('La imagen de la historia es requerida');
  if (data.duration !== undefined) {
    const n = Math.trunc(Number(data.duration));
    if (!Number.isFinite(n) || n < 1) {
      throw new Error('La duración debe ser de al menos 1 segundo');
    }
  }
  storyLinkFields(data);
}

export async function getStoriesAction(token: string): Promise<StoryRow[]> {
  await requirePermission(token, 'settings');
  const pb = await getDataPB(token);
  const rows = await getAllRecords(pb, 'stories', { sort: 'sort,created' });
  return rows.map(mapStory);
}

export async function createStoryAction(data: StoryInput, token: string) {
  await requirePermission(token, 'settings');
  validateStoryWriteInput(data);
  const pb = await getDataPB(token);
  const duration = Math.max(1, Math.trunc(Number(data.duration)) || 5);
  const rec = await pb.collection('stories').create({
    name: (data.name || '').trim(),
    image: (data.image || '').trim(),
    duration,
    active: data.active !== false,
    sort: Number(data.sort) || 0,
    ...storyLinkFields(data),
  });
  return mapStory(rec);
}

export async function updateStoryAction(id: string, data: StoryInput, token: string) {
  if (!id) throw new Error('ID de historia requerido');
  await requirePermission(token, 'settings');
  const pb = await getDataPB(token);
  const body: Record<string, unknown> = {};
  if (data.name !== undefined) {
    const name = data.name.trim();
    if (!name) throw new Error('El nombre de la historia es requerido');
    body.name = name;
  }
  if (data.image !== undefined) {
    const image = data.image.trim();
    if (!image) throw new Error('La imagen de la historia es requerida');
    body.image = image;
  }
  if (data.duration !== undefined) {
    const n = Math.trunc(Number(data.duration));
    if (!Number.isFinite(n) || n < 1) {
      throw new Error('La duración debe ser de al menos 1 segundo');
    }
    body.duration = n;
  }
  if (data.active !== undefined) body.active = data.active === true;
  if (data.sort !== undefined) body.sort = Number(data.sort) || 0;
  if (data.linkType !== undefined) {
    Object.assign(body, storyLinkFields(data));
  } else if (
    data.productId !== undefined ||
    data.offerId !== undefined
  ) {
    // If link ids change without linkType, caller should provide linkType; ignore partials.
  }
  const rec = await pb.collection('stories').update(id, body);
  return mapStory(rec);
}

export async function deleteStoryAction(id: string, token: string) {
  if (!id) throw new Error('ID de historia requerido');
  await requirePermission(token, 'settings');
  const pb = await getDataPB(token);
  await pb.collection('stories').delete(id);
  return true;
}
