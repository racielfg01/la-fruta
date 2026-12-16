// lib/admin-store.ts
import { create } from "zustand";
import { Product } from "./store";
import {
  getAdminData,
  addProductAction,
  editProductAction,
  removeProductAction,
  addCategoryAction,
  editCategoryAction,
  removeCategoryAction,
  addDeliveryZoneAction,
  editDeliveryZoneAction,
  removeDeliveryZoneAction,
  addUserAction,
  editUserAction,
  removeUserAction,
  setOrderStatusAction,
  setPaymentStatusAction,
  addCurrencyAction,
  editCurrencyAction,
  removeCurrencyAction,
  setDefaultCurrencyAction,
  addOfferAction,
  editOfferAction,
  removeOfferAction,
} from "@/app/actions/admin";
import {
  createRoleAction,
  updateRoleAction,
  deleteRoleAction,
} from "@/app/actions/admin-extras";
import { useAuthStore } from "./auth-context";
import type { RolePermissions } from "./permissions";
import type { AdminOffer, OfferInput } from "./offers";
export { ALL_PERMISSIONS, NO_PERMISSIONS } from "./permissions";
export type { RolePermissions } from "./permissions";

// Tipos (coinciden con la base de datos real)
export interface Category {
  id: string;
  name: string;
  description: string;
  image: string;
  /** Clave del SVG permitido en `lib/category-icons.ts`. */
  icon?: string;
  active: boolean;
  habilitada: boolean;
}

export interface DeliveryZone {
  id: string;
  name: string;
  minDistance: number;
  maxDistance: number;
  price: number;
  estimatedTime: string;
  active: boolean;
  province?: string;
  municipality?: string;
}

export interface User {
  id: string;
  name: string;
  email: string;
  phone: string;
  address: string;
  status: "active" | "inactive" | "suspended";
  created_at: string;
  total_orders: number;
  total_spent: number;
  role_id: number;
  // Id real del rol del usuario (relación de PocketBase). role_id numérico
  // queda como espejo legado: 2 = admin, 1 = resto.
  roleId?: string;
  gender?: string | null;
  birth_date?: string;
}

export interface OrderItem {
  productId: string;
  offerId?: string;
  productName: string;
  quantity: number;
  price: number;
}

export interface Order {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  contactPhone?: string;
  contactCarnet?: string;
  items: OrderItem[];
  subtotal: number;
  deliveryFee: number;
  total: number;
  status: "pending" | "confirmed" | "preparing" | "shipped" | "delivered" | "cancelled";
  paymentMethod: string;
  paymentStatus: "pending" | "paid" | "refunded";
  deliveryAddress: string;
  deliveryNotes: string;
  /** Franja de entrega guardada: "morning" | "afternoon" ("" = sin franja). */
  deliverySlot?: string;
  /** Etiqueta legible de la franja ("Mañana"/"Tarde"). */
  deliverySlotLabel?: string;
  currencyCode: string;
  zoneId: string;
  cancelReason?: string;
  receipt?: string;
  reference?: string;
  bankName?: string;
  accountNumber?: string;
  transferAmount?: number;
  cashAmount?: number;
  exchangeRateUsed?: number;
  createdAt: string;
  updatedAt: string;
  /** Momento real en que la orden pasó a «Entregado». */
  deliveredAt?: string;
  deliveryRating?: number;
  deliveryComment?: string;
}

export interface Currency {
  id: string;
  code: string;
  name: string;
  symbol: string;
  exchangeRate: number;
  isDefault: boolean;
  isActive: boolean;
  discountPercent?: number;
}

export interface Role {
  id: string;
  name: string;
  description: string;
  permissions?: RolePermissions;
}

export interface Province {
  id: string;
  name: string;
  active: boolean;
}

export interface Municipality {
  id: string;
  name: string;
  id_provincia: string;
  active: boolean;
}

interface AdminStore {
  loaded: boolean;
  loading: boolean;
  products: Product[];
  categories: Category[];
  deliveryZones: DeliveryZone[];
  users: User[];
  orders: Order[];
  currencies: Currency[];
  roles: Role[];
  offers: AdminOffer[];

  initialize: () => Promise<void>;
  refresh: () => Promise<void>;

  addProduct: (product: Product) => Promise<void>;
  updateProduct: (id: string, product: Partial<Product>) => Promise<void>;
  deleteProduct: (id: string) => Promise<void>;

  addCategory: (category: Category) => Promise<void>;
  updateCategory: (id: string, category: Partial<Category>) => Promise<void>;
  deleteCategory: (id: string) => Promise<void>;

  addDeliveryZone: (zone: DeliveryZone) => Promise<void>;
  updateDeliveryZone: (id: string, zone: Partial<DeliveryZone>) => Promise<void>;
  deleteDeliveryZone: (id: string) => Promise<void>;

  addUser: (user: User) => Promise<void>;
  updateUser: (id: string, user: Partial<User>) => Promise<void>;
  deleteUser: (id: string) => Promise<void>;

  updateOrderStatus: (id: string, status: Order["status"], reason?: string) => Promise<void>;
  updatePaymentStatus: (id: string, status: Order["paymentStatus"]) => Promise<void>;

  addCurrency: (currency: Currency) => Promise<Currency | undefined>;
  updateCurrency: (id: string, currency: Partial<Currency>) => Promise<void>;
  deleteCurrency: (id: string) => Promise<void>;
  setDefaultCurrency: (id: string) => Promise<void>;

  addRole: (role: Role) => Promise<void>;
  updateRole: (id: string, data: Partial<Role>) => Promise<void>;
  deleteRole: (id: string) => Promise<void>;

  addOffer: (data: OfferInput) => Promise<void>;
  updateOffer: (id: string, data: Partial<OfferInput>) => Promise<void>;
  deleteOffer: (id: string) => Promise<void>;
}

// Helper para obtener el token actual (fuera del store para evitar ciclos)
const getAuthToken = () => {
  const token = useAuthStore.getState().token;
  if (!token) throw new Error("No hay token de autenticación. Inicia sesión nuevamente.");
  return token;
};

const withTimeout = <T>(promise: Promise<T>, ms: number): Promise<T> => {
  let timeoutId: NodeJS.Timeout;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timeoutId = setTimeout(() => reject(new Error(`Timeout after ${ms}ms`)), ms);
  });
  return Promise.race([promise, timeoutPromise]).finally(() => clearTimeout(timeoutId));
};

export const useAdminStore = create<AdminStore>()((set, get) => {
  const fetchAdminData = async (options?: { background?: boolean }) => {
    if (get().loading) return;
    const isBackground = options?.background && get().loaded;
    if (!isBackground) set({ loading: true });
    try {
      const token = getAuthToken();
      const data = await withTimeout(getAdminData(token), 15000);
      set({
        products: data.products as Product[],
        categories: data.categories as unknown as Category[],
        deliveryZones: data.deliveryZones as DeliveryZone[],
        users: data.users as User[],
        orders: data.orders as Order[],
        currencies: data.currencies as unknown as Currency[],
        roles: data.roles as unknown as Role[],
        offers: data.offers as AdminOffer[],
        loaded: true,
        loading: false,
      });
    } catch (error) {
      console.error("Failed to load admin data:", error);
      set({ loading: false });
      // Si el error es por token inválido, cerrar sesión y redirigir
      if (error instanceof Error && error.message.includes("autenticación")) {
        useAuthStore.getState().logout();
        window.location.href = "/auth/login";
      }
    }
  };

  return {
  loaded: false,
  loading: false,
  products: [],
  categories: [],
  deliveryZones: [],
  users: [],
  orders: [],
  currencies: [],
  roles: [],
  offers: [],

  initialize: async () => {
    if (get().loaded || get().loading) return;
    await fetchAdminData();
  },

  refresh: async () => {
    await fetchAdminData({ background: true });
  },

  addProduct: async (product) => {
    const token = getAuthToken();
    const created = await addProductAction(product, token);
    set({ products: [...get().products, created as Product] });
  },
  updateProduct: async (id, data) => {
    const token = getAuthToken();
    await editProductAction(id, data, token);
    set({ products: get().products.map((p) => (p.id === id ? { ...p, ...data } : p)) });
  },
  deleteProduct: async (id) => {
    const token = getAuthToken();
    await removeProductAction(id, token);
    set({ products: get().products.filter((p) => p.id !== id) });
  },

  addCategory: async (category) => {
    const token = getAuthToken();
    const created = await addCategoryAction(category, token);
    set({ categories: [...get().categories, created as Category] });
  },
  updateCategory: async (id, data) => {
    const token = getAuthToken();
    await editCategoryAction(id, data, token);
    set({ categories: get().categories.map((c) => (c.id === id ? { ...c, ...data } : c)) });
  },
  deleteCategory: async (id) => {
    const token = getAuthToken();
    await removeCategoryAction(id, token);
    set({ categories: get().categories.filter((c) => c.id !== id) });
  },

  addDeliveryZone: async (zone) => {
    const token = getAuthToken();
    const created = await addDeliveryZoneAction(zone, token);
    set({ deliveryZones: [...get().deliveryZones, created as DeliveryZone] });
  },
  updateDeliveryZone: async (id, data) => {
    const token = getAuthToken();
    await editDeliveryZoneAction(id, data, token);
    set({ deliveryZones: get().deliveryZones.map((z) => (z.id === id ? { ...z, ...data } : z)) });
  },
  deleteDeliveryZone: async (id) => {
    const token = getAuthToken();
    await removeDeliveryZoneAction(id, token);
    set({ deliveryZones: get().deliveryZones.filter((z) => z.id !== id) });
  },

  addUser: async (user) => {
    const token = getAuthToken();
    await addUserAction(user, token);
    set({ users: [...get().users, user] });
  },
  updateUser: async (id, data) => {
    const token = getAuthToken();
    await editUserAction(id, data, token);
    set({ users: get().users.map((u) => (u.id === id ? { ...u, ...data } : u)) });
  },
  deleteUser: async (id) => {
    const token = getAuthToken();
    await removeUserAction(id, token);
    set({ users: get().users.filter((u) => u.id !== id) });
  },

  updateOrderStatus: async (id, status, reason) => {
    const token = getAuthToken();
    await setOrderStatusAction(id, status, token, reason);
    set({
      orders: get().orders.map((o) =>
        o.id === id
          ? {
              ...o,
              status,
              cancelReason: status === 'cancelled' ? reason?.trim() || o.cancelReason : o.cancelReason,
              updatedAt: new Date().toISOString(),
            }
          : o
      ),
    });
  },
  updatePaymentStatus: async (id, paymentStatus) => {
    const token = getAuthToken();
    await setPaymentStatusAction(id, paymentStatus, token);
    set({
      orders: get().orders.map((o) =>
        o.id === id ? { ...o, paymentStatus, updatedAt: new Date().toISOString() } : o
      ),
    });
  },

  addCurrency: async (currency) => {
    const token = getAuthToken();
    const created = await addCurrencyAction(currency, token);
    set({ currencies: [...get().currencies, created as Currency] });
    return created;
  },
  updateCurrency: async (id, data) => {
    const token = getAuthToken();
    await editCurrencyAction(id, data, token);
    set({ currencies: get().currencies.map((c) => (c.id === id ? { ...c, ...data } : c)) });
  },
  deleteCurrency: async (id) => {
    const token = getAuthToken();
    await removeCurrencyAction(id, token);
    set({ currencies: get().currencies.filter((c) => c.id !== id) });
  },
  setDefaultCurrency: async (id) => {
    const token = getAuthToken();
    await setDefaultCurrencyAction(id, token);
    set({ currencies: get().currencies.map((c) => ({ ...c, isDefault: c.id === id })) });
  },

  addRole: async (role) => {
    const token = getAuthToken();
    const created = await createRoleAction({ name: role.name, description: role.description, permissions: role.permissions }, token);
    set({ roles: [...get().roles, { ...role, id: created.id }] });
  },
  updateRole: async (id, data) => {
    const token = getAuthToken();
    await updateRoleAction(id, { name: data.name || '', description: data.description, permissions: data.permissions }, token);
    set({ roles: get().roles.map((r) => (r.id === id ? { ...r, ...data } : r)) });
  },
  deleteRole: async (id) => {
    const token = getAuthToken();
    await deleteRoleAction(id, token);
    set({ roles: get().roles.filter((r) => r.id !== id) });
  },

  addOffer: async (data) => {
    const token = getAuthToken();
    const created = await addOfferAction(data, token);
    set({ offers: [created, ...get().offers] });
  },
  updateOffer: async (id, data) => {
    const token = getAuthToken();
    const updated = await editOfferAction(id, data, token);
    set({ offers: get().offers.map((o) => (o.id === id ? updated : o)) });
  },
  deleteOffer: async (id) => {
    const token = getAuthToken();
    await removeOfferAction(id, token);
    set({ offers: get().offers.filter((o) => o.id !== id) });
  },
  };
});