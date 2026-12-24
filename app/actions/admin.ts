'use server';

import { getRoleIds } from '@/lib/auth';
import { requirePermission } from '@/lib/admin-auth';
import { PERMISSION_KEYS, sectionsForPermissions } from '@/lib/permissions';
import { getAdminPB, getTokenPB, getAllRecords, sanitize, buildOrFilter } from '@/lib/pocketbase';
import { resolveRoleForSave } from '@/lib/user-roles';
import { restoreOrderStock } from '@/lib/order-stock';
import { orderDates } from '@/lib/order-dates';
import { deliverySlotLabel } from '@/lib/delivery-slot';
import { deliveryRatingFromRecord } from '@/lib/order-ratings';
import { isValidCategoryIcon } from '@/lib/category-icons';
import { notifyNewUser } from '@/lib/push/notify';
import { after } from 'next/server';
import { revalidatePath } from 'next/cache';
import type PocketBase from 'pocketbase';
import { Product } from '@/lib/store';
import { Category, DeliveryZone, User, Order, Currency } from '@/lib/admin-store';
import { AdminOffer, OfferInput, toAdminOffer, toIsoOfferDate, validateOfferInput } from '@/lib/offers';
import { buildZoneCreateRecord, buildZonePriceUpdate } from '@/lib/delivery-zones-excel';
import { buildProductPriceUpdate } from '@/lib/product-prices-excel';
import {
  buildOfferCreateRecord,
  MAX_OFFER_IMPORT_ROWS,
  type OfferCreation,
} from '@/lib/offer-excel';
import { normalizeTextKey } from '@/lib/sheet-values';
import { randomBytes } from 'crypto';

async function getDataPB(token: string): Promise<PocketBase> {
  try {
    return await getAdminPB();
  } catch {
    return getTokenPB(token);
  }
}

/**
 * La portada, las categorías y las fichas de producto se sirven con caché.
 * Al guardar productos u ofertas (precio, stock, visibilidad) se invalida el
 * catálogo entero para que el cambio se vea en la siguiente visita.
 */
function revalidateStorefront() {
  try {
    revalidatePath('/', 'layout');
  } catch {
    // Fuera de una petición (pruebas unitarias) no hay caché que invalidar.
  }
}

async function getRoleIdByName(name: string, token: string): Promise<string> {
  const pb = await getDataPB(token);
  const roles = await getAllRecords(pb, 'roles', { filter: `name = "${sanitize(name)}"` });
  return roles[0]?.id || '';
}

async function getCategoryIdByName(name: string, token: string): Promise<string> {
  const pb = await getDataPB(token);
  const cats = await getAllRecords(pb, 'categories', { filter: `name = "${sanitize(name)}"` });
  return cats[0]?.id || '';
}

function parseJson<T>(raw: unknown, fallback: T): T {
  if (raw === null || raw === undefined || raw === '') return fallback;
  if (typeof raw === 'object') return raw as T;
  try {
    return JSON.parse(raw as string) as T;
  } catch {
    return fallback;
  }
}

function mapProduct(p: any) {
  return {
    ...p,
    price: Number(p.price),
    stock: p.stock ?? 0,
    inStock: p.in_stock ?? (p.stock ?? 0) > 0,
    visible: p.is_visible ?? true,
    category: p.expand?.category?.name || p.category || '',
    availableMunicipalities: (p.available_municipalities || '')
      .split(',')
      .map((s: string) => s.trim())
      .filter(Boolean),
    productLocations: parseJson(p.product_locations, []),
    priceMargin: p.price_margin ? Number(p.price_margin) : null,
  };
}

function mapDeliveryZone(z: any) {
  return {
    ...z,
    price: Number(z.price),
    minDistance: Number(z.min_distance) || 0,
    maxDistance: Number(z.max_distance) || 0,
    estimatedTime: z.estimated_time || '',
    active: z.active !== false,
    province: z.province || '',
    municipality: z.municipality || '',
  };
}

function mapOrder(o: any) {
  return {
    ...orderDates(o),
    ...deliveryRatingFromRecord(o),
    id: o.id,
    userId: o.user_id,
    userName: o.user_name,
    userEmail: o.user_email,
    contactPhone: o.contact_phone || '',
    contactCarnet: o.contact_carnet || '',
    subtotal: Number(o.subtotal),
    deliveryFee: Number(o.delivery_fee),
    total: Number(o.total),
    status: o.status,
    paymentMethod: o.payment_method,
    paymentStatus: o.payment_status,
    deliveryAddress: o.delivery_address,
    deliveryNotes: o.delivery_notes || '',
    deliverySlot: o.delivery_slot || '',
    deliverySlotLabel: deliverySlotLabel(o.delivery_slot),
    currencyCode: o.currency_code || 'CUP',
    zoneId: o.zone_id || '',
    cancelReason: o.cancel_reason || '',
    receipt: o.receipt || '',
    reference: o.reference || '',
    bankName: o.bank_name || '',
    accountNumber: o.account_number || '',
    transferAmount: Number(o.transfer_amount) || 0,
    cashAmount: Number(o.cash_amount) || 0,
    exchangeRateUsed: Number(o.exchange_rate_used) || 0,
  };
}

export async function getAdminData(token: string) {
  // Entra cualquier rol con al menos un permiso; las colecciones devueltas
  // se acotan abajo con sectionsForPermissions.
  const { permissions: perms } = await requirePermission(token, PERMISSION_KEYS);

  const pb = await getDataPB(token);
  const sections = sectionsForPermissions(perms);

  const [products, categories, deliveryZones, users, orders, currencies, roles, offers] = await Promise.all([
    sections.products ? getAllRecords(pb, 'products', { sort: 'name', expand: 'category' }) : Promise.resolve([]),
    sections.products ? getAllRecords(pb, 'categories', { sort: 'name' }) : Promise.resolve([]),
    sections.deliveryZones ? getAllRecords(pb, 'delivery_zones', { sort: 'name' }) : Promise.resolve([]),
    sections.users ? getAllRecords(pb, 'users', { sort: '-created', expand: 'role_id' }) : Promise.resolve([]),
    sections.orders ? getAllRecords(pb, 'orders', { sort: '-created_at' }) : Promise.resolve([]),
    sections.currencies ? getAllRecords(pb, 'currencies', { sort: 'code' }) : Promise.resolve([]),
    sections.roles ? getAllRecords(pb, 'roles', { sort: 'name' }) : Promise.resolve([]),
    sections.offers ? getAllRecords(pb, 'offers', { sort: '-created' }) : Promise.resolve([]),
  ]);

  const roleIds = sections.users ? await getRoleIds() : { admin: '', client: '' };

  // Los ítems van en pocas consultas: OR por lotes de orden y agrupado aquí
  // (antes: un query order_items por cada orden — N+1).
  const ids = orders.map((order: any) => String(order.id));
  const itemsByOrder = new Map<string, any[]>();
  for (let i = 0; i < ids.length; i += 100) {
    const filter = buildOrFilter(
      'order_id',
      ids.slice(i, i + 100)
    );
    const items = await getAllRecords(pb, 'order_items', { filter: filter! });
    for (const item of items) {
      const key = String(item.order_id);
      const list = itemsByOrder.get(key) || [];
      list.push(item);
      itemsByOrder.set(key, list);
    }
  }

  const ordersFixed = orders.map((order: any) => {
    const items = itemsByOrder.get(String(order.id)) || [];
    return {
      ...mapOrder(order),
      items: items
        .sort((a: any, b: any) => String(a.id).localeCompare(String(b.id)))
        .map((item: any) => ({
          productId: item.product_id,
          offerId: item.offer_id || undefined,
          productName: item.product_name,
          quantity: item.quantity,
          price: Number(item.price),
        })),
    };
  });

  return {
    products: products.map(mapProduct),
    categories,
    deliveryZones: deliveryZones.map(mapDeliveryZone),
    users: users.map((u: any) => ({
      ...u,
      role_id: roleIds.admin
        ? (u.role_id === roleIds.admin ? 2 : 1)
        : (u.expand?.role_id?.name === 'admin' ? 2 : 1),
      // roleId preserva el id real de la relación para que el diálogo de
      // edición pueda preseleccionar y guardar roles personalizados.
      roleId: u.role_id || '',
    })),
    orders: ordersFixed,
    currencies: currencies.map((c: any) => ({
      id: c.id,
      code: c.code,
      name: c.name,
      symbol: c.symbol,
      exchangeRate: Number(c.exchange_rate) || 1,
      isDefault: c.is_default === true,
      isActive: c.is_active !== false,
      discountPercent: Math.max(0, Math.min(100, Number(c.discount_percent) || 0)),
    })),
    roles: roles.map((r: any) => ({
      id: r.id,
      name: r.name,
      description: r.description || '',
      permissions: r.permissions ? (typeof r.permissions === 'string' ? JSON.parse(r.permissions) : r.permissions) : undefined,
    })),
    offers: offers.map((o: any) => toAdminOffer(o)),
  };
}

export async function addProductAction(product: Product, token: string) {
  await requirePermission(token, 'products');
  const pb = await getDataPB(token);
  const categoryId = await getCategoryIdByName(product.category, token);
  const record = await pb.collection('products').create({
    id: product.id,
    name: product.name,
    description: product.description,
    price: product.price,
    unit: product.unit,
    image: product.image,
    category: categoryId,
    origin: product.origin,
    stock: product.stock,
    in_stock: product.stock > 0,
    is_visible: product.visible,
    available_municipalities: (product.availableMunicipalities || []).join(','),
    product_locations: JSON.stringify(product.productLocations || []),
    price_margin: product.priceMargin ?? null,
  });
  revalidateStorefront();
  return { ...product, id: record.id };
}

export async function editProductAction(id: string, data: Partial<Product>, token: string) {
  await requirePermission(token, 'products');
  const pb = await getDataPB(token);
  const updateData: any = {};
  if (data.name !== undefined) updateData.name = data.name;
  if (data.description !== undefined) updateData.description = data.description;
  if (data.price !== undefined) updateData.price = data.price;
  if (data.unit !== undefined) updateData.unit = data.unit;
  if (data.image !== undefined) updateData.image = data.image;
  if (data.category !== undefined) updateData.category = await getCategoryIdByName(data.category, token);
  if (data.origin !== undefined) updateData.origin = data.origin;
  if (data.stock !== undefined) {
    updateData.stock = data.stock;
    updateData.in_stock = data.stock > 0;
  }
  if (data.visible !== undefined) updateData.is_visible = data.visible;
  if (data.availableMunicipalities !== undefined) {
    updateData.available_municipalities = (data.availableMunicipalities || []).join(',');
  }
  if (data.productLocations !== undefined) {
    updateData.product_locations = JSON.stringify(data.productLocations || []);
  }
  if (data.priceMargin !== undefined) {
    updateData.price_margin = data.priceMargin;
  }
  if (Object.keys(updateData).length === 0) return;
  await pb.collection('products').update(id, updateData);
  revalidateStorefront();
}

type ProductPriceUpdates = { id: string; price: number }[];

/**
 * Aplica la plantilla Excel: actualiza el precio base de los productos.
 * Nunca crea productos; las filas desconocidas se rechazan antes de llegar aquí.
 */
export async function applyProductPriceImportAction(
  updates: ProductPriceUpdates,
  token: string
): Promise<{ updated: number }> {
  await requirePermission(token, 'products');
  if (updates.length === 0) return { updated: 0 };

  const pb = await getDataPB(token);
  let updated = 0;
  for (const item of updates) {
    await pb.collection('products').update(item.id, buildProductPriceUpdate(item.price));
    updated += 1;
  }

  if (updated > 0) revalidateStorefront();
  return { updated };
}

export async function removeProductAction(id: string, token: string) {
  await requirePermission(token, 'products');
  const pb = await getDataPB(token);
  await pb.collection('products').delete(id);
  revalidateStorefront();
}

export async function addCategoryAction(category: Category, token: string) {
  await requirePermission(token, 'products');
  const pb = await getDataPB(token);
  const record = await pb.collection('categories').create({
    id: category.id,
    name: category.name,
    description: category.description,
    image: category.image,
    ...(isValidCategoryIcon(category.icon) ? { icon: category.icon } : {}),
  });
  revalidateStorefront();
  return { ...category, id: record.id };
}

export async function editCategoryAction(id: string, data: Partial<Category>, token: string) {
  await requirePermission(token, 'products');
  const pb = await getDataPB(token);
  const updateData: any = {};
  if (data.name !== undefined) updateData.name = data.name;
  if (data.description !== undefined) updateData.description = data.description;
  if (data.image !== undefined) updateData.image = data.image;
  if (data.icon !== undefined) {
    // Lista cerrada: un valor arbitrario nunca llega a la base de datos.
    updateData.icon = isValidCategoryIcon(data.icon) ? data.icon : null;
  }
  if (Object.keys(updateData).length === 0) return;
  await pb.collection('categories').update(id, updateData);
  revalidateStorefront();
}

export async function removeCategoryAction(id: string, token: string) {
  await requirePermission(token, 'products');
  const pb = await getDataPB(token);
  await pb.collection('categories').delete(id);
  revalidateStorefront();
}

export async function addDeliveryZoneAction(zone: DeliveryZone, token: string) {
  await requirePermission(token, 'shipping');
  const pb = await getDataPB(token);
  const record = await pb.collection('delivery_zones').create({
    id: zone.id,
    name: zone.name,
    min_distance: zone.minDistance,
    max_distance: zone.maxDistance,
    price: zone.price,
    estimated_time: zone.estimatedTime,
    active: zone.active,
    province: zone.province || '',
    municipality: zone.municipality || '',
  });
  return { ...zone, id: record.id };
}

export async function editDeliveryZoneAction(id: string, data: Partial<DeliveryZone>, token: string) {
  await requirePermission(token, 'shipping');
  const pb = await getDataPB(token);
  const updateData: any = {};
  if (data.name !== undefined) updateData.name = data.name;
  if (data.minDistance !== undefined) updateData.min_distance = data.minDistance;
  if (data.maxDistance !== undefined) updateData.max_distance = data.maxDistance;
  if (data.price !== undefined) updateData.price = data.price;
  if (data.estimatedTime !== undefined) updateData.estimated_time = data.estimatedTime;
  if (data.active !== undefined) updateData.active = data.active;
  if (data.province !== undefined) updateData.province = data.province || '';
  if (data.municipality !== undefined) updateData.municipality = data.municipality || '';
  if (Object.keys(updateData).length === 0) return;
  await pb.collection('delivery_zones').update(id, updateData);
}

export async function removeDeliveryZoneAction(id: string, token: string) {
  await requirePermission(token, 'shipping');
  const pb = await getDataPB(token);
  await pb.collection('delivery_zones').delete(id);
}

type ZoneImportUpdates = { id: string; price: number }[];
type ZoneImportCreates = Parameters<typeof buildZoneCreateRecord>[0][];

/**
 * Aplica el resultado de una plantilla Excel: actualiza precios existentes
 * y crea las zonas nuevas. Devuelve las zonas creadas ya con su id real.
 */
export async function applyDeliveryZoneImportAction(
  plan: { updates: ZoneImportUpdates; creates: ZoneImportCreates },
  token: string
) {
  await requirePermission(token, 'shipping');
  const pb = await getDataPB(token);

  let updated = 0;
  for (const item of plan.updates) {
    await pb.collection('delivery_zones').update(item.id, buildZonePriceUpdate(item.price));
    updated += 1;
  }

  const created: DeliveryZone[] = [];
  for (const item of plan.creates) {
    const record = await pb.collection('delivery_zones').create(buildZoneCreateRecord(item));
    created.push({
      id: record.id,
      name: record.name,
      minDistance: Number(record.min_distance) || 0,
      maxDistance: Number(record.max_distance) || 0,
      price: Number(record.price) || 0,
      estimatedTime: record.estimated_time || '',
      active: record.active !== false,
      province: record.province || '',
      municipality: record.municipality || '',
    });
  }

  return { updated, created };
}

function generatePassword(): string {
  const upper = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const lower = 'abcdefghijklmnopqrstuvwxyz';
  const digits = '0123456789';
  const all = upper + lower + digits;
  const bytes = randomBytes(12);
  let pw = '';
  pw += upper[bytes[0] % upper.length];
  pw += lower[bytes[1] % lower.length];
  pw += digits[bytes[2] % digits.length];
  for (let i = 3; i < 12; i++) pw += all[bytes[i] % all.length];
  return pw.split('').sort(() => randomBytes(1)[0] % 256 - 128).join('');
}

export async function addUserAction(user: Omit<User, 'id'>, token: string) {
  await requirePermission(token, 'users');
  const pb = await getDataPB(token);
  const roleIds = await getRoleIds();
  const roleId =
    resolveRoleForSave(user, roleIds) ||
    (await getRoleIdByName(user.role_id === 2 ? 'admin' : 'client', token));
  const password = generatePassword();
  const record = await pb.collection('users').create({
    name: user.name,
    email: user.email,
    phone: user.phone,
    address: user.address,
    role_id: roleId,
    password,
    passwordConfirm: password,
    status: user.status,
    total_orders: 0,
    total_spent: 0,
  });
  if (user.role_id !== 2) {
    after(() => notifyNewUser({ userId: record.id, name: record.name }));
  }
  return { id: record.id, ...user, password };
}

export async function editUserAction(id: string, data: Partial<User>, token: string) {
  await requirePermission(token, 'users');
  const pb = await getDataPB(token);
  const updateData: any = {};
  if (data.name !== undefined) updateData.name = data.name;
  if (data.email !== undefined) updateData.email = data.email;
  if (data.phone !== undefined) updateData.phone = data.phone;
  if (data.address !== undefined) updateData.address = data.address;
  if (data.roleId !== undefined || data.role_id !== undefined) {
    const roleIds = await getRoleIds();
    const roleId =
      resolveRoleForSave(data, roleIds) ||
      (await getRoleIdByName(data.role_id === 2 ? 'admin' : 'client', token));
    // '' significaría que no se pudo resolver el rol: no enviarlo, porque
    // PocketBase interpretaría la relación vacía y borraría el rol del usuario.
    if (roleId) updateData.role_id = roleId;
  }
  if (data.status !== undefined) updateData.status = data.status;
  if (Object.keys(updateData).length === 0) return;
  await pb.collection('users').update(id, updateData);
}

export async function removeUserAction(id: string, token: string) {
  await requirePermission(token, 'users');
  const pb = await getDataPB(token);
  await pb.collection('users').delete(id);
}

const VALID_ORDER_TRANSITIONS: Record<string, string[]> = {
  pending: ['confirmed', 'cancelled'],
  confirmed: ['preparing', 'cancelled'],
  preparing: ['shipped', 'cancelled'],
  shipped: ['delivered'],
  delivered: [],
  cancelled: [],
};

export async function setOrderStatusAction(
  orderId: string,
  status: Order['status'],
  token: string,
  reason?: string
) {
  await requirePermission(token, 'orders');
  const pb = await getDataPB(token);
  const order = await pb.collection('orders').getOne(orderId);
  const allowed = VALID_ORDER_TRANSITIONS[order.status] || [];
  if (!allowed.includes(status)) {
    throw new Error(`No se puede cambiar de "${order.status}" a "${status}"`);
  }
  if (status === 'cancelled') {
    if (!reason || !reason.trim()) {
      throw new Error('El motivo de cancelación es obligatorio');
    }
    await pb.collection('orders').update(orderId, {
      status,
      cancel_reason: reason.trim(),
    });
    // ponytail: reposición fuera del mutex de creación (orden manual y rara);
    // si se necesitara consistencia total, compartir el lock de orders.ts.
    await restoreOrderStock(pb, order);
    return;
  }
  const update: Record<string, unknown> = { status };
  if (status === 'delivered') {
    // Fecha real de entrega: de ella dependen las 72 h para valorar.
    update.delivered_at = new Date().toISOString();
  }
  await pb.collection('orders').update(orderId, update);
}

const VALID_PAYMENT_TRANSITIONS: Record<string, string[]> = {
  pending: ['confirmed', 'paid', 'failed'],
  confirmed: ['paid', 'failed'],
  paid: [],
  failed: ['pending'],
};

export async function setPaymentStatusAction(orderId: string, paymentStatus: Order['paymentStatus'], token: string) {
  await requirePermission(token, 'orders');
  const pb = await getDataPB(token);
  const order = await pb.collection('orders').getOne(orderId);
  const allowed = VALID_PAYMENT_TRANSITIONS[order.payment_status] || [];
  if (!allowed.includes(paymentStatus)) {
    throw new Error(`No se puede cambiar pago de "${order.payment_status}" a "${paymentStatus}"`);
  }
  await pb.collection('orders').update(orderId, { payment_status: paymentStatus });
}

export async function addCurrencyAction(currency: Currency, token: string) {
  await requirePermission(token, 'settings');
  const pb = await getDataPB(token);
  const record = await pb.collection('currencies').create({
    id: currency.id,
    code: currency.code,
    name: currency.name,
    symbol: currency.symbol,
    exchange_rate: currency.exchangeRate,
    discount_percent: Math.max(0, Math.min(100, Number(currency.discountPercent) || 0)),
    is_default: currency.isDefault || false,
    is_active: currency.isActive !== false,
  });
  return { ...currency, id: record.id };
}

export async function editCurrencyAction(id: string, data: Partial<Currency>, token: string) {
  await requirePermission(token, 'settings');
  const pb = await getDataPB(token);
  const updateData: any = {};
  if (data.code !== undefined) updateData.code = data.code;
  if (data.name !== undefined) updateData.name = data.name;
  if (data.symbol !== undefined) updateData.symbol = data.symbol;
  if (data.exchangeRate !== undefined) updateData.exchange_rate = data.exchangeRate;
  if (data.discountPercent !== undefined) updateData.discount_percent = Math.max(0, Math.min(100, Number(data.discountPercent) || 0));
  if (data.isDefault !== undefined) updateData.is_default = data.isDefault;
  if (data.isActive !== undefined) updateData.is_active = data.isActive;
  if (Object.keys(updateData).length === 0) return;
  await pb.collection('currencies').update(id, updateData);
}

export async function removeCurrencyAction(id: string, token: string) {
  await requirePermission(token, 'settings');
  const pb = await getDataPB(token);
  await pb.collection('currencies').delete(id);
}

export async function setDefaultCurrencyAction(id: string, token: string) {
  await requirePermission(token, 'settings');
  const pb = await getDataPB(token);
  await getAllRecords(pb, 'currencies', {
    filter: 'is_default = true',
  }).then((currencies: any) =>
    Promise.all(currencies.map((c: any) =>
      pb.collection('currencies').update(c.id, { is_default: false })
    ))
  );
  await pb.collection('currencies').update(id, { is_default: true });
}

// ── Ofertas ──────────────────────────────────────────────────────────────
// El precio de la oferta es FINAL: se guarda tal cual y nunca se le aplica
// el margen de ganancia (ni en portada, ni en carrito, ni en el checkout).

export async function addOfferAction(data: OfferInput, token: string): Promise<AdminOffer> {
  await requirePermission(token, 'offers');
  const pb = await getDataPB(token);
  if (data.type === 'product' && !data.productId) {
    throw new Error('Selecciona el producto de la rebaja');
  }
  const record = await pb.collection('offers').create({
    name: data.name.trim(),
    description: data.description.trim(),
    price: Number(data.price),
    currency_code: (data.currencyCode || 'CUP').toUpperCase(),
    type: data.type,
    // Relación solo cuando la rebaja respalda la oferta; los combos no la llevan.
    ...(data.type === 'product' && data.productId ? { product_id: data.productId } : {}),
    image: data.image || '',
    end_date: toIsoOfferDate(data.endDate),
    notes: String(data.notes ?? ''),
    active: !!data.active,
    usd_only: data.usdOnly ?? true,
  });
  revalidateStorefront();
  return toAdminOffer(record as Record<string, any>);
}

export async function editOfferAction(id: string, data: Partial<OfferInput>, token: string): Promise<AdminOffer> {
  await requirePermission(token, 'offers');
  const pb = await getDataPB(token);
  const updateData: any = {};
  if (data.name !== undefined) updateData.name = data.name.trim();
  if (data.description !== undefined) updateData.description = data.description.trim();
  if (data.price !== undefined) updateData.price = Number(data.price);
  if (data.currencyCode !== undefined) updateData.currency_code = data.currencyCode.toUpperCase();
  if (data.type !== undefined) updateData.type = data.type;
  if (data.image !== undefined) updateData.image = data.image || '';
  if (data.notes !== undefined) updateData.notes = data.notes || '';
  if (data.active !== undefined) updateData.active = !!data.active;
  if (data.endDate !== undefined) updateData.end_date = toIsoOfferDate(data.endDate);
  if (data.productId !== undefined) {
    // Combo: relación limpia (null); rebaja: el producto elegido.
    updateData.product_id = data.type === 'combo' || !data.productId ? null : data.productId;
  }
  if (data.usdOnly !== undefined) updateData.usd_only = data.usdOnly;
  if (Object.keys(updateData).length === 0) {
    const current = await pb.collection('offers').getOne(id);
    return toAdminOffer(current as Record<string, any>);
  }
  const record = await pb.collection('offers').update(id, updateData);
  revalidateStorefront();
  return toAdminOffer(record as Record<string, any>);
}

export async function removeOfferAction(id: string, token: string) {
  await requirePermission(token, 'offers');
  const pb = await getDataPB(token);
  await pb.collection('offers').delete(id);
  revalidateStorefront();
}

/**
 * Aplica una importación Excel: crea ofertas nuevas, nunca actualiza. Todo el
 * lote se valida antes de escribir para no dejar ofertas a medias si una fila
 * es dudosa o su nombre choca con una oferta que ya existe.
 */
export async function applyOfferImportAction(
  creations: OfferCreation[],
  token: string
): Promise<{ created: AdminOffer[] }> {
  await requirePermission(token, 'offers');
  if (creations.length === 0) return { created: [] };

  if (creations.length > MAX_OFFER_IMPORT_ROWS) {
    throw new Error(
      `El archivo tiene ${creations.length} filas; el máximo es ${MAX_OFFER_IMPORT_ROWS}.`
    );
  }

  const pb = await getDataPB(token);
  const [existing, products] = await Promise.all([
    getAllRecords(pb, 'offers'),
    getAllRecords(pb, 'products'),
  ]);
  const existingNames = new Set(
    existing
      .map((o: any) => normalizeTextKey(String(o.name ?? '')))
      .filter(Boolean)
  );
  const productIds = new Set(products.map((p: any) => String(p.id)));
  const seen = new Set<string>();

  for (const item of creations) {
    if (item.type !== 'combo' && item.type !== 'product') {
      throw new Error(`Tipo no reconocido en la fila ${item.row}: "${item.type}"`);
    }
    if (typeof item.active !== 'boolean') {
      throw new Error(`Estado activo no reconocido en la fila ${item.row}`);
    }
    if (!validateOfferInput({ ...item, image: "" })) {
      throw new Error(
        `Oferta inválida en la fila ${item.row}: completa nombre, descripción, precio, vencimiento y producto de la rebaja`
      );
    }
    if (item.type === 'product' && !productIds.has(item.productId)) {
      throw new Error(`Producto no encontrado en la fila ${item.row}: "${item.productId}"`);
    }
    const key = normalizeTextKey(item.name);
    if (existingNames.has(key)) {
      throw new Error(
        `Ya existe una oferta con el nombre "${item.name}" (fila ${item.row}); no se sobrescribió nada`
      );
    }
    if (seen.has(key)) {
      throw new Error(`Nombre repetido en la fila ${item.row}: "${item.name}"`);
    }
    seen.add(key);
  }

  const created: AdminOffer[] = [];
  const createdIds: string[] = [];
  try {
    for (const item of creations) {
      const record = await pb.collection('offers').create(buildOfferCreateRecord(item));
      createdIds.push(String(record.id));
      created.push(toAdminOffer(record as Record<string, any>));
    }
  } catch (error) {
    // Si PocketBase falla a mitad, no dejamos un lote creado a medias.
    for (const id of createdIds) {
      try {
        await pb.collection('offers').delete(id);
      } catch {
        // No tapamos el error original con un fallo al deshacer.
      }
    }
    throw error;
  }
  if (created.length > 0) revalidateStorefront();
  return { created };
}
