import { create } from 'zustand';
import { getPublicSettings } from '@/app/actions/public';

export interface StoreSettings {
  storeName: string;
  storeDescription: string;
  logo: string;
  /** Imagen que se ve al compartir el link de la tienda (URL). */
  shareImage?: string;
  /**
   * Categorías del menú como tarjetas con imagen. `categoriesNavList` fija
   * cuáles aparecen y en qué orden; vacío = todas, en orden alfabético.
   */
  categoryCards?: boolean;
  categoriesNavList?: string[];
  theme: 'light' | 'dark' | 'system';
  font: string;
  background_color: string;
  primary_color: string;
  accent_color: string;
  success_color: string;
  warning_color: string;
  light_background_color: string;
  light_primary_color: string;
  light_accent_color: string;
  light_success_color: string;
  light_warning_color: string;
  font_family: string;
  /** Margen de ganancia (%) sobre el precio CUP. */
  priceMargin?: number;
  /** Métodos de pago visibles en el checkout. */
  showPaymentCash?: boolean;
  showPaymentTransfer?: boolean;
  /** Número de WhatsApp para soporte (formato internacional, solo dígitos). */
  whatsappPhone?: string;
  /** Envío gratis a partir de este monto en CUP. 0 o vacío = desactivado. */
  freeShippingMin?: number;
  /** Horario de atención visible en la tienda (texto libre). */
  storeSchedule?: string;
  /** Muestra los banners/carrusel en la portada. */
  showHomeBanners?: boolean;
}

const EMPTY: StoreSettings = {
  storeName: '', storeDescription: '', logo: '', shareImage: '', theme: 'system', font: 'poppins',
  background_color: '', primary_color: '', accent_color: '', success_color: '', warning_color: '',
  light_background_color: '', light_primary_color: '', light_accent_color: '', light_success_color: '', light_warning_color: '',
  font_family: '',
  priceMargin: 0,
  showPaymentCash: true,
  showPaymentTransfer: true,
  whatsappPhone: '',
  freeShippingMin: 0,
  storeSchedule: 'Lunes a sábado, 8:00 AM - 6:00 PM',
  showHomeBanners: true,
  categoryCards: false,
  categoriesNavList: [],
};

interface SettingsState {
  settings: StoreSettings;
  loading: boolean;
  initialized: boolean;
  init: () => Promise<void>;
  setSettings: (s: StoreSettings) => void;
}

export const useSettingsStore = create<SettingsState>((set, get) => ({
  settings: EMPTY,
  loading: true,
  initialized: false,
  init: async () => {
    if (get().initialized) return;
    const data = await getPublicSettings();
    const s: StoreSettings = {
      storeName: data.storeName || 'MercaToma',
      storeDescription: data.storeDescription || 'Del campo a tu mesa',
      logo: data.logo || '',
      shareImage: data.shareImage || '',
      theme: (data.theme as StoreSettings['theme']) || 'system',
      font: data.font || 'poppins',
      background_color: data.background_color || '',
      primary_color: data.primary_color || '',
      accent_color: data.accent_color || '',
      success_color: data.success_color || '',
      warning_color: data.warning_color || '',
      light_background_color: data.light_background_color || '',
      light_primary_color: data.light_primary_color || '',
      light_accent_color: data.light_accent_color || '',
      light_success_color: data.light_success_color || '',
      light_warning_color: data.light_warning_color || '',
      font_family: data.font_family || '',
      priceMargin: Number(data.priceMargin) || 0,
      showPaymentCash: data.showPaymentCash !== false,
      showPaymentTransfer: data.showPaymentTransfer !== false,
      whatsappPhone: data.whatsappPhone || '',
      freeShippingMin: Number(data.freeShippingMin) || 0,
      storeSchedule: data.storeSchedule || 'Lunes a sábado, 8:00 AM - 6:00 PM',
      showHomeBanners: data.showHomeBanners !== false,
      categoryCards: data.categoryCards === true,
      categoriesNavList: Array.isArray(data.categoriesNavList) ? data.categoriesNavList : [],
    };
    set({ settings: s, loading: false, initialized: true });
    applyBrandCSS(s);
  },
  setSettings: (settings) => set({ settings }),
}));

export function applyBrandCSS(s: Partial<StoreSettings>) {
  const r = document.documentElement.style;
  if (s.primary_color) r.setProperty('--color-primary', s.primary_color);
  if (s.accent_color) r.setProperty('--color-accent', s.accent_color);
  if (s.success_color) r.setProperty('--color-success', s.success_color);
  if (s.warning_color) r.setProperty('--color-warning', s.warning_color);
  if (s.background_color) r.setProperty('--color-background', s.background_color);
  if (s.light_primary_color) r.setProperty('--color-light-primary', s.light_primary_color);
  if (s.light_accent_color) r.setProperty('--color-light-accent', s.light_accent_color);
  if (s.light_success_color) r.setProperty('--color-light-success', s.light_success_color);
  if (s.light_warning_color) r.setProperty('--color-light-warning', s.light_warning_color);
  if (s.light_background_color) r.setProperty('--color-light-background', s.light_background_color);
  if (s.font_family) r.setProperty('--font-family', s.font_family);
}
