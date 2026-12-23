'use server';

import { getPB, getAllRecords } from '@/lib/pocketbase';
import { isValidCategoryIcon } from '@/lib/category-icons';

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
    id: p.id,
    name: p.name,
    description: p.description || '',
    price: Number(p.price),
    unit: p.unit || '',
    image: p.image || '',
    category: p.expand?.category?.name || p.category || '',
    origin: p.origin || '',
    stock: p.stock ?? 0,
    inStock: p.in_stock ?? (p.stock ?? 0) > 0,
    visible: p.is_visible ?? true,
    availableMunicipalities: (p.available_municipalities || '')
      .split(',')
      .map((s: string) => s.trim())
      .filter(Boolean),
    productLocations: parseJson(p.product_locations, []),
    priceMargin: p.price_margin ? Number(p.price_margin) : null,
  };
}

async function loadWithRetry(fn: () => Promise<any>, retries = 4, delayMs = 3000): Promise<any> {
  for (let i = 0; i < retries; i++) {
    try {
      return await fn();
    } catch (error: any) {
      const isConnectionError =
        error?.message?.includes?.('fetch failed') ||
        error?.message?.includes?.('ETIMEDOUT') ||
        error?.message?.includes?.('EAI_AGAIN') ||
        error?.message?.includes?.('failed to fetch') ||
        error?.code === 'ETIMEDOUT' ||
        error?.code === 'UND_ERR_CONNECT_TIMEOUT';
      if (isConnectionError && i < retries - 1) {
        console.log(`PB connection attempt ${i + 1} failed, retrying in ${delayMs}ms...`);
        await new Promise(r => setTimeout(r, delayMs));
        delayMs *= 2;
        continue;
      }
      throw error;
    }
  }
}

export async function getPublicProductById(id: string) {
  try {
    const pb = getPB();
    const product = await loadWithRetry(() =>
      pb.collection('products').getOne(id, { expand: 'category' })
    );
    if (product.is_visible === false) return null;
    return mapProduct(product);
  } catch (error) {
    console.error(`Error fetching product ${id}:`, error);
    return null;
  }
}

export async function getPublicProducts() {
  try {
    const pb = getPB();
    let products: any[];
    try {
      products = await loadWithRetry(() =>
        getAllRecords(pb, 'products', {
          filter: 'is_visible = true',
          sort: 'name',
          expand: 'category',
          fields: 'id,name,description,price,unit,image,category,origin,stock,in_stock,is_visible,available_municipalities,product_locations,price_margin,expand.category.name',
        })
      );
    } catch {
      products = await loadWithRetry(() =>
        getAllRecords(pb, 'products', {
          sort: 'name',
          expand: 'category',
          fields: 'id,name,description,price,unit,image,category,origin,stock,in_stock,is_visible,available_municipalities,product_locations,price_margin,expand.category.name',
        })
      );
      // El fallback (sin filtro server-side) no debe exponer productos ocultos.
      products = products.filter((p: any) => p.is_visible !== false);
    }
    const categories = await loadWithRetry(() =>
      getAllRecords(pb, 'categories', { sort: 'name', fields: 'id,name,icon,image' })
    );
    const categoryIcons: Record<string, string> = {};
    const categoryImages: Record<string, string> = {};
    for (const category of categories) {
      if (isValidCategoryIcon(category.icon)) {
        categoryIcons[category.name] = category.icon;
      }
      if (category.name && category.image) {
        categoryImages[category.name] = category.image;
      }
    }
    return {
      products: products.map(mapProduct),
      categories: categories.map((c: any) => c.name),
      categoryIcons,
      categoryImages,
    };
  } catch (error) {
    console.error('Error fetching public products:', error);
    return { products: [], categories: [], categoryIcons: {}, categoryImages: {} };
  }
}
