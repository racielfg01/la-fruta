"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { Header } from "@/components/header";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Checkbox } from "@/components/ui/checkbox";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useCartStore, DeliveryLocation, type CartItem } from "@/lib/store";
import { displayProductCupPrice, effectiveCupPrice, effectiveMargin } from "@/lib/price-margin";
import { useMarginConfig } from "@/lib/use-price-margin";
import { useSettingsStore } from "@/lib/settings-store";
import { buildPaymentOptions, type PaymentOption } from "@/lib/payment-options";
import { useAuthStore } from "@/lib/auth-context";
import { getPublicDeliveryZones } from "@/app/actions/public";
import { useRefreshCartPrices } from "@/lib/use-refresh-cart-prices";
import type { DeliveryZone } from "@/lib/admin-store";
import {
  ShoppingBag,
  ArrowRight,
  CreditCard,
  User,
  IdCard,
  Phone,
  MapPin,
  Truck,
  Banknote,
  Shield,
  Loader2,
  Building2,
  BadgeCheck,
  AlertCircle,
  Copy,
  UploadCloud,
  X,
  CheckCircle2,
  FileText,
  Bookmark,
  Plus,
  Clock,
} from "lucide-react";
import { useMemo } from "react";
import Link from "next/link";
import { getPublicCurrencies } from "@/app/actions/public-currencies";
import { createOrderAction } from "@/app/actions/orders";
import {
  getBeneficiariesAction,
  createBeneficiaryAction,
  deleteBeneficiaryAction,
  getUserAddressesAction,
  createUserAddressAction,
  updateUserAddressAction,
  deleteUserAddressAction,
  type Beneficiary,
  type UserAddress,
} from "@/app/actions/saved";
import {
  getPublicPaymentMethods,
  type PublicPaymentMethod,
} from "@/app/actions/public";
import { isValidPhone } from "@/lib/contact-validation";
import { useCurrencyStore } from "@/lib/currency-store";
import { chooseCurrency } from "@/lib/currency-selection";
import { currencySavingForItems } from "@/lib/usd-saving";
import { planSaveAddress } from "@/lib/saved-addresses";
import { ProductImage } from "@/components/product-image";
import SavingHint from "@/components/saving-hint";
import { toast } from "@/lib/toast";
import { useUploadThing } from "@/lib/uploadthing";
import {
  isReceiptImage,
  receiptFileError,
  receiptUploadErrorMessage,
} from "@/lib/receipt";
import { DELIVERY_SLOTS, deliverySlotLabel } from "@/lib/delivery-slot";

// -------------------------------
// Tipos de pago
// -------------------------------
interface Currency {
  id: string;
  code: string;
  name: string;
  symbol: string;
  exchangeRate: number;
  isDefault: boolean;
  discountPercent?: number;
}

// -------------------------------
// Componente de sección con paso
// -------------------------------
function Section({
  step,
  title,
  description,
  children,
}: {
  step: number;
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-xl border bg-card">
      <header className="flex items-start gap-3 border-b px-4 py-3 sm:px-5 sm:py-4">
        <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
          {step}
        </span>
        <div className="min-w-0">
          <h2 className="text-sm font-semibold sm:text-base">{title}</h2>
          {description && (
            <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>
          )}
        </div>
      </header>
      <div className="px-4 py-4 sm:px-5 sm:py-5">{children}</div>
    </section>
  );
}

// -------------------------------
// Chip seleccionable reutilizable
// -------------------------------
function SavedChip({
  label,
  sublabel,
  onUse,
  onDelete,
  active,
}: {
  label: string;
  sublabel?: string;
  onUse: () => void;
  onDelete?: () => void;
  active?: boolean;
}) {
  return (
    <div
      className={`group inline-flex max-w-full items-center gap-1.5 rounded-full border py-1 pl-3 pr-1 text-xs transition-colors hover:border-primary/40 hover:bg-primary/5 ${
        active ? "border-primary bg-primary/5" : "bg-background"
      }`}
    >
      <button
        type="button"
        onClick={onUse}
        className="min-w-0 truncate text-left"
        title={sublabel ? `${label} · ${sublabel}` : label}
      >
        <span className="font-medium">{label}</span>
        {sublabel && (
          <span className="text-muted-foreground"> · {sublabel}</span>
        )}
      </button>
      {onDelete && (
        <button
          type="button"
          onClick={onDelete}
          aria-label={`Eliminar ${label}`}
          className="rounded-full p-0.5 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
        >
          <X className="h-3 w-3" />
        </button>
      )}
    </div>
  );
}

export default function CheckoutPage() {
  const router = useRouter();
  const { items, clearCart, setDeliveryLocation, userLocation, hasUsdOnlyOffer } =
    useCartStore();
  // El resumen debe mostrar los precios actuales, no los guardados al añadir.
  useRefreshCartPrices();
  const {
    user,
    isAuthenticated,
    isLoading: authLoading,
    token,
  } = useAuthStore();
  const [deliveryZones, setDeliveryZones] = useState<DeliveryZone[]>([]);
  const [zonesLoading, setZonesLoading] = useState(false);

  const [isProcessing, setIsProcessing] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const processingRef = useRef(false);
  const [currencies, setCurrencies] = useState<Currency[]>([]);
  const [selectedCurrency, setSelectedCurrency] = useState<Currency | null>(
    null,
  );
  const [isLoadingCurrencies, setIsLoadingCurrencies] = useState(true);
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const cupCurrency = useMemo(
    () => currencies.find((c) => c.code === "CUP") || null,
    [currencies],
  );
  const marginState = useMarginConfig();
  const freeShippingMin = useSettingsStore((s) => s.settings.freeShippingMin) || 0;
  // Precio CUP por unidad: las líneas de oferta ya traen el precio FINAL
  // (sin margen); al resto se le aplica el margen solo si el display es CUP.
  const itemDisplayCup = (it: CartItem) =>
    it.offer
      ? it.product.price
      : displayProductCupPrice(
          it.product.price,
          { globalMargin: marginState.globalMargin, productMargin: it.product.priceMargin ?? null },
          selectedCurrency?.code,
        );
  // Transferencia
  const [paymentMethods, setPaymentMethods] = useState<PublicPaymentMethod[]>(
    [],
  );
  const [selectedMethodId, setSelectedMethodId] = useState("");
  const [receiptUrl, setReceiptUrl] = useState("");
  const [receiptName, setReceiptName] = useState("");
  const [receiptIsImage, setReceiptIsImage] = useState(false);
  const [receiptUploadError, setReceiptUploadError] = useState("");
  const [uploading, setUploading] = useState(false);
  const [reference, setReference] = useState("");

  // Cuadrícula de pago: un tile por método activo. La moneda la define el
  // método; ya no hay selector de moneda aparte.
  const paymentOptions = useMemo(
    () =>
      buildPaymentOptions({
        methods: paymentMethods,
        activeCurrencyCodes: currencies.map((c) => c.code),
        // Si alguna oferta del carrito es solo USD, solo se pueden pagar en USD.
        allowedCurrencyCodes: hasUsdOnlyOffer ? ["USD"] : undefined,
      }),
    [paymentMethods, currencies, hasUsdOnlyOffer],
  );
  const selectedOption = paymentOptions.find(
    (o) => o.id === selectedMethodId,
  );

  // Validación
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [touchedFields, setTouchedFields] = useState<Record<string, boolean>>(
    {},
  );
  const zoneRef = useRef<HTMLButtonElement>(null);
  const addressRef = useRef<HTMLInputElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const carnetRef = useRef<HTMLInputElement>(null);
  const phoneRef = useRef<HTMLInputElement>(null);
  const receiptRef = useRef<HTMLDivElement>(null);
  const receiptInputRef = useRef<HTMLInputElement>(null);

  const scrollToField = (ref: React.RefObject<HTMLElement | null>) => {
    ref.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    (ref.current as HTMLElement | null)?.focus?.();
  };

  const markTouched = (field: string) =>
    setTouchedFields((prev) => ({ ...prev, [field]: true }));

  const clearFieldError = (field: string) =>
    setFieldErrors((prev) => {
      if (!(field in prev)) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });

  const { startUpload } = useUploadThing("receipt", {
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    onClientUploadComplete: (res) => {
      const uploaded = res?.[0];
      if (!uploaded?.ufsUrl) {
        setReceiptUploadError(receiptUploadErrorMessage(null));
        return;
      }
      setReceiptUrl(uploaded.ufsUrl);
      setReceiptName(uploaded.name);
      setReceiptIsImage(isReceiptImage(uploaded.type));
      setReceiptUploadError("");
      clearFieldError("receipt");
      toast.success("Comprobante subido correctamente");
    },
    onUploadError: (error) => {
      setReceiptUploadError(receiptUploadErrorMessage(error));
    },
  });

  const validateField = (field: string, value: string) => {
    let message = "";
    if (field === "address" && !value.trim())
      message = "La dirección de entrega es obligatoria";
    if (field === "name" && !value.trim())
      message = "El nombre completo es obligatorio";
    if (field === "phone") {
      if (!value.trim()) message = "El teléfono del receptor es obligatorio";
      else if (!isValidPhone(value))
        message = "Ingresa un teléfono válido, por ejemplo +53 5123 4567";
    }
    if (field === "carnet") {
      if (!value.trim()) message = "El carnet de identidad es obligatorio";
      else if (!/^\d{11}$/.test(value))
        message = "El carnet de identidad debe tener 11 dígitos";
    }
    setFieldErrors((prev) => {
      const next = { ...prev };
      if (message) next[field] = message;
      else delete next[field];
      return next;
    });
  };

  useEffect(() => {
    getPublicPaymentMethods().then(setPaymentMethods).catch(() => {});
  }, []);

  const applyOption = (option: PaymentOption) => {
    const currency = currencies.find((c) => c.code === option.currencyCode);
    if (!currency) return;
    setSelectedCurrency(currency);
    useCurrencyStore.getState().setCurrency(currency.id);
    setSelectedMethodId(option.id);
    if (!option.requiresReceipt) {
      setReceiptUrl("");
      setReceiptName("");
      setReceiptIsImage(false);
      setReceiptUploadError("");
    }
    clearFieldError("payment");
    clearFieldError("receipt");
  };

  const handleOptionChange = (id: string) => {
    const option = paymentOptions.find((o) => o.id === id);
    if (option?.available) applyOption(option);
  };

  // Preselección: efectivo de la moneda global; si no, el primer tile
  // disponible. Si el método elegido deja de estar disponible (desactivado o
  // sin cupo), se reubica.
  const optionsKey = paymentOptions
    .map((o) => `${o.id}:${o.available ? 1 : 0}`)
    .join("|");

  useEffect(() => {
    if (isLoadingCurrencies) return;
    const current = paymentOptions.find((o) => o.id === selectedMethodId);
    if (current?.available) return;
    const globalId = useCurrencyStore.getState().currencyId;
    const globalCode = currencies.find((c) => c.id === globalId)?.code;
    const preferred =
      paymentOptions.find(
        (o) =>
          o.available && o.kind === "cash" && o.currencyCode === globalCode,
      ) || paymentOptions.find((o) => o.available);
    if (preferred) applyOption(preferred);
    else setSelectedMethodId("");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [optionsKey, selectedMethodId, isLoadingCurrencies]);

  const handleReceiptUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setReceiptUploadError("");
    clearFieldError("receipt");
    const fileError = receiptFileError(file);
    if (fileError) {
      setReceiptUploadError(fileError);
      e.target.value = "";
      return;
    }
    setUploading(true);
    try {
      await startUpload([file]);
    } catch {
      setReceiptUploadError(
        (current) =>
          current ||
          "No pudimos conectar. Revisa tu conexión e inténtalo de nuevo.",
      );
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const copyToClipboard = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(`${label} copiado`);
    } catch {
      toast.error("No se pudo copiar, cópialo manualmente");
    }
  };

  // Envío
  const [selectedZoneId, setSelectedZoneId] = useState<string>("");
  const [address, setAddress] = useState("");
  const [saveAddress, setSaveAddress] = useState(false);
  const [alias, setAlias] = useState("");
  const [zone, setZone] = useState("");
  const [deliveryNotes, setDeliveryNotes] = useState("");
  const [deliverySlot, setDeliverySlot] = useState<string>("");

  // Contacto
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    carnet: "",
    phone: "",
  });
  const [saveContact, setSaveContact] = useState(false);

  const [beneficiarios, setBeneficiarios] = useState<Beneficiary[]>([]);
  const [savingBeneficiary, setSavingBeneficiary] = useState(false);
  const [addresses, setAddresses] = useState<UserAddress[]>([]);
  const [savingAddress, setSavingAddress] = useState(false);
  const [selectedAddressId, setSelectedAddressId] = useState<string>("");

  useEffect(() => {
    if (!isAuthenticated || !token) return;
    getBeneficiariesAction(token).then(setBeneficiarios).catch(() => {});
    getUserAddressesAction(token).then(setAddresses).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated, token]);

  const handleSaveBeneficiary = async () => {
    if (!token) return;
    const errors: Record<string, string> = {};
    if (!formData.name.trim())
      errors.name = "El nombre completo es obligatorio";
    if (!formData.phone.trim()) {
      errors.phone = "El teléfono del receptor es obligatorio";
    } else if (!isValidPhone(formData.phone)) {
      errors.phone = "Ingresa un teléfono válido, por ejemplo +53 5123 4567";
    }
    if (Object.keys(errors).length > 0) {
      setFieldErrors((prev) => ({ ...prev, ...errors }));
      setTouchedFields((prev) => ({ ...prev, name: true, phone: true }));
      scrollToField(errors.name ? nameRef : phoneRef);
      return;
    }
    setSavingBeneficiary(true);
    try {
      await createBeneficiaryAction(
        {
          fullName: formData.name,
          phone: formData.phone,
          carnet: formData.carnet,
        },
        token,
      );
      setBeneficiarios(await getBeneficiariesAction(token));
      setSaveContact(false);
      toast.success("Contacto guardado");
    } catch (error: any) {
      toast.error(error?.message || "No se pudo guardar el contacto");
    } finally {
      setSavingBeneficiary(false);
    }
  };

  const handleDeleteBeneficiary = async (id: string) => {
    if (!token) return;
    try {
      await deleteBeneficiaryAction(id, token);
      setBeneficiarios(await getBeneficiariesAction(token));
      toast.success("Contacto eliminado");
    } catch (error: any) {
      toast.error(error?.message || "No se pudo eliminar el contacto");
    }
  };

  const handleSaveAddress = async () => {
    if (!token) return;
    if (!address.trim()) {
      markTouched("address");
      validateField("address", address);
      scrollToField(addressRef);
      return;
    }
    const finalZone = zone.trim() || selectedZone?.name || "";
    const plan = planSaveAddress(addresses, {
      address,
      zone: finalZone,
      alias,
      notes: deliveryNotes,
    });
    if (plan.kind === "update") {
      // La dirección ya existe: en vez de rechazarla y perder las
      // instrucciones, actualizamos alias y notas de esa misma dirección.
      setSavingAddress(true);
      try {
        await updateUserAddressAction(
          plan.id,
          { alias: plan.alias, notes: plan.notes },
          token,
        );
        setAddresses(await getUserAddressesAction(token));
        setSaveAddress(false);
        toast.success("Dirección actualizada");
      } catch (error: any) {
        toast.error(error?.message || "No se pudo actualizar la dirección");
      } finally {
        setSavingAddress(false);
      }
      return;
    }
    setSavingAddress(true);
    try {
      await createUserAddressAction(
        {
          alias: alias.trim() || "Mi dirección",
          address: address.trim(),
          zone: finalZone,
          notes: deliveryNotes.trim(),
        },
        token,
      );
      setAddresses(await getUserAddressesAction(token));
      setAlias("");
      setSaveAddress(false);
      toast.success("Dirección guardada");
    } catch (error: any) {
      toast.error(error?.message || "No se pudo guardar la dirección");
    } finally {
      setSavingAddress(false);
    }
  };

  const handleDeleteAddress = async (id: string) => {
    if (!token) return;
    try {
      await deleteUserAddressAction(id, token);
      setAddresses(await getUserAddressesAction(token));
      if (selectedAddressId === id) setSelectedAddressId("");
      toast.success("Dirección eliminada");
    } catch (error: any) {
      toast.error(error?.message || "No se pudo eliminar la dirección");
    }
  };

  const handleUseAddress = (d: UserAddress) => {
    setAddress(d.address);
    setZone(d.zone || "");
    setAlias(d.alias);
    setDeliveryNotes(d.notes || "");
    setSelectedAddressId(d.id);
    // Si la zona guardada coincide con una zona activa, seleccionarla para no
    // forzar al usuario a elegirla de nuevo (y calcular el envío).
    const match = activeZones.find((z) => z.name === d.zone);
    if (match) {
      setSelectedZoneId(match.id);
      clearFieldError("zone");
    }
    clearFieldError("address");
    toast.success(`Dirección "${d.alias}" aplicada`);
  };

  // Cargar monedas
  useEffect(() => {
    const loadCurrencies = async () => {
      setIsLoadingCurrencies(true);
      const data = await getPublicCurrencies();
      setCurrencies(data);
      const globalId = useCurrencyStore.getState().currencyId;
      setSelectedCurrency(chooseCurrency(data, globalId));
      setIsLoadingCurrencies(false);
    };
    loadCurrencies();
  }, []);

  // Inicializar zonas (colección pública; el checkout no carga datos admin)
  useEffect(() => {
    if (!token || zonesLoading || deliveryZones.length > 0) return;
    setZonesLoading(true);
    getPublicDeliveryZones()
      .then(setDeliveryZones)
      .catch(console.error)
      .finally(() => setZonesLoading(false));
  }, [token, zonesLoading, deliveryZones.length]);

  // Auth
  useEffect(() => {
    if (!authLoading) {
      if (!isAuthenticated) {
        const sharedToken = sessionStorage.getItem('sharedCartToken');
        const redirect = sharedToken ? `/cart?shared=${encodeURIComponent(sharedToken)}` : '/checkout';
        sessionStorage.setItem("redirectAfterLogin", redirect);
        router.push("/auth/login");
      } else {
        setIsCheckingAuth(false);
      }
    }
  }, [isAuthenticated, authLoading, router]);

  // Datos usuario
  useEffect(() => {
    if (isAuthenticated && user) {
      setFormData((prev) => ({
        ...prev,
        name: user.name || "",
        email: user.email || "",
        phone: user.phone || "",
      }));
    }
  }, [isAuthenticated, user]);

  // Zonas activas filtradas por la ubicación del cliente. Las zonas sin
  // provincia/municipio asignados (legacy) valen en cualquier ubicación; si
  // ninguna coincide (p. ej. ninguna zona ubicada), se muestran todas.
  const activeZones = useMemo(() => {
    const actives = deliveryZones.filter((z) => z.active);
    if (!userLocation?.province) return actives;
    const matches = actives.filter(
      (z) =>
        (!z.province || z.province === userLocation.province) &&
        (!z.municipality || z.municipality === userLocation.municipality)
    );
    return matches.length > 0 ? matches : actives;
  }, [deliveryZones, userLocation]);
  const selectedZone = activeZones.find((z) => z.id === selectedZoneId);

  // Totales — en CUP se muestra/cobra el precio con margen; resto base.
  const subtotalBase = items.reduce(
    (sum, it) => sum + itemDisplayCup(it) * it.quantity,
    0,
  );
  // El umbral de envío gratis está configurado en CUP: comparar en CUP real.
  const subtotalCupForShipping = items.reduce(
    (sum, it) =>
      sum +
      (it.offer
        ? it.product.price
        : effectiveCupPrice(it.product.price, {
            globalMargin: marginState.globalMargin,
            productMargin: it.product.priceMargin ?? null,
          })) *
        it.quantity,
    0,
  );
  const isFreeShipping = freeShippingMin > 0 && subtotalCupForShipping >= freeShippingMin;
  const deliveryFeeBase = selectedZone ? (isFreeShipping ? 0 : selectedZone.price) : 0;
  const totalBase = subtotalBase + deliveryFeeBase;


  const convertAmount = (amountInCUP: number): number => {
    if (!selectedCurrency || !cupCurrency) return amountInCUP;
    return (
      Math.round(
        (amountInCUP / cupCurrency.exchangeRate) *
          selectedCurrency.exchangeRate *
          100,
      ) / 100
    );
  };

  // Tasa del día, siempre en CUP: "1 USD = 780.00 CUP".
  const rateHint = useMemo(() => {
    if (!cupCurrency) return null;
    const other =
      selectedCurrency && selectedCurrency.code !== "CUP"
        ? selectedCurrency
        : currencies.find((c) => c.code === "USD");
    if (!other || !other.exchangeRate) return null;
    const perUnit = cupCurrency.exchangeRate / other.exchangeRate;
    return `1 ${other.code} = ${perUnit.toFixed(2)} ${cupCurrency.code}`;
  }, [selectedCurrency, cupCurrency, currencies]);

  // Importe en una moneda concreta (no la seleccionada).
  const convertTo = (amountInCUP: number, target: Currency | null): number => {
    if (!target || !cupCurrency) return amountInCUP;
    return (
      Math.round(
        (amountInCUP / cupCurrency.exchangeRate) * target.exchangeRate * 100,
      ) / 100
    );
  };

  // Descuentos por moneda (configurables en admin).
  const usdCurrency = useMemo(
    () => currencies.find((c) => c.code === "USD") || null,
    [currencies],
  );
  const cupDiscount = Number(currencies.find((c) => c.code === "CUP")?.discountPercent) || 0;
  const selectedDiscount = Number(selectedCurrency?.discountPercent) || 0;
  const usdDiscount = Number(usdCurrency?.discountPercent) || 0;

  // Comparación CUP vs USD (para el aviso "paga en USD y ahorra").
  const saving = useMemo(
    () =>
      currencySavingForItems(
        items.map((it) => ({
          basePriceCup: it.product.price,
          quantity: it.quantity,
          marginPct: it.offer
            ? 0
            : effectiveMargin({
                globalMargin: marginState.globalMargin,
                productMargin: it.product.priceMargin ?? null,
              }),
        })),
        {
          deliveryFeeCup: deliveryFeeBase,
          fromDiscountPercent: cupDiscount,
          toDiscountPercent: usdDiscount,
        },
      ),
    [items, marginState.globalMargin, deliveryFeeBase, cupDiscount, usdDiscount],
  );

  // Total en USD real (con descuento USD aplicado), convertido por tasa.
  const usdTotal = usdCurrency
    ? convertTo(saving.totalWithoutMarginCup, usdCurrency)
    : 0;

  // Comparación CUP vs moneda seleccionada (para "En CUP serían..." cuando se paga en otra moneda).
  const cupCompare = useMemo(
    () =>
      currencySavingForItems(
        items.map((it) => ({
          basePriceCup: it.product.price,
          quantity: it.quantity,
          marginPct: it.offer
            ? 0
            : effectiveMargin({
                globalMargin: marginState.globalMargin,
                productMargin: it.product.priceMargin ?? null,
              }),
        })),
        {
          deliveryFeeCup: deliveryFeeBase,
          fromDiscountPercent: cupDiscount,
          toDiscountPercent: selectedDiscount,
        },
      ),
    [items, marginState.globalMargin, deliveryFeeBase, cupDiscount, selectedDiscount],
  );

  const switchToUsd = () => {
    const option = paymentOptions.find(
      (o) => o.available && o.currencyCode === "USD",
    );
    if (option) applyOption(option);
  };

  const subtotalConverted = convertAmount(subtotalBase);
  const deliveryFeeConverted = convertAmount(deliveryFeeBase);
  const totalConverted = convertAmount(totalBase);

  // Ubicación global
  useEffect(() => {
    if (selectedZone && address) {
      const deliveryLocation: DeliveryLocation = {
        address,
        city: "",
        lat: 0,
        lng: 0,
      };
      setDeliveryLocation(deliveryLocation);
    }
  }, [selectedZone, address, setDeliveryLocation]);

  // Prellenar zona del bloque guardar
  useEffect(() => {
    if (selectedZone?.name && zone.trim() === "") setZone(selectedZone.name);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedZone?.name]);

  const validateCheckout = () => {
    const errors: Record<string, string> = {};
    if (!selectedZoneId) errors.zone = "Selecciona una zona de envío";
    if (!address.trim())
      errors.address = "La dirección de entrega es obligatoria";
    if (!deliverySlot)
      errors.slot = "Elige una franja de entrega (Mañana o Tarde)";
    if (!formData.name.trim())
      errors.name = "El nombre completo es obligatorio";
    if (!formData.phone.trim())
      errors.phone = "El teléfono del receptor es obligatorio";
    else if (!isValidPhone(formData.phone))
      errors.phone = "Ingresa un teléfono válido, por ejemplo +53 5123 4567";
    if (!formData.carnet.trim())
      errors.carnet = "El carnet de identidad es obligatorio";
    else if (!/^\d{11}$/.test(formData.carnet))
      errors.carnet = "El carnet de identidad debe tener 11 dígitos";
    if (!selectedCurrency)
      errors.currency =
        "No pudimos cargar las monedas de pago. Recarga la página.";
    if (selectedCurrency && !selectedOption?.available)
      errors.payment = `No hay un método de pago disponible en ${selectedCurrency.code}`;
    if (selectedOption?.requiresReceipt && !receiptUrl)
      errors.receipt = "Adjunta el comprobante de la transferencia";

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setTouchedFields({
        zone: true,
        address: true,
        slot: true,
        name: true,
        phone: true,
        carnet: true,
        receipt: true,
      });
      const refMap: Record<string, React.RefObject<HTMLElement | null>> = {
        zone: zoneRef,
        address: addressRef,
        name: nameRef,
        phone: phoneRef,
        carnet: carnetRef,
        receipt: receiptRef,
      };
      const firstError = Object.keys(errors).find((k) => refMap[k]);
      if (firstError) scrollToField(refMap[firstError]);
      else toast.error(Object.values(errors)[0]);
      return false;
    }

    setFieldErrors({});
    return true;
  };

  const requestConfirmation = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!validateCheckout()) return;
    setConfirmOpen(true);
  };

  const handleSubmit = async () => {
    if (processingRef.current || isProcessing) return;
    if (!validateCheckout()) return;
    if (!selectedCurrency || !selectedZone || !selectedOption) return;
    processingRef.current = true;
    setIsProcessing(true);

    try {
      const orderItems = items.map((item) => ({
        // Líneas de oferta: el producto real de la rebaja o vacío (combo).
        // Nunca el id sintético offer_<id>: el servidor busca productos con él.
        productId: item.offer ? item.offer.productId : item.product.id,
        offerId: item.offer?.id,
        productName: item.product.name,
        quantity: item.quantity,
        price: item.product.price,
      }));

      const deliveryAddress =
        zone.trim() && !address.includes(zone.trim())
          ? `${address.trim()}, ${zone.trim()}`
          : address.trim();

      const orderData = {
        userId: user!.id,
        userName: formData.name,
        userEmail: formData.email,
        contactPhone: formData.phone,
        contactCarnet: formData.carnet,
        items: orderItems,
        subtotal: subtotalBase,
        deliveryFee: deliveryFeeBase,
        total: totalBase,
        paymentMethodId: selectedOption.methodId,
        paymentMethod: selectedOption.kind,
        deliveryAddress,
        deliveryNotes: deliveryNotes.trim(),
        deliverySlot,
        currencyCode: selectedCurrency.code,
        zoneId: selectedZone.id,
        municipalityId: userLocation?.municipality,
        provinceId: userLocation?.province,
        ...(selectedOption.kind === "transfer"
          ? {
              receipt: receiptUrl,
              reference: reference.trim() || `Pedido ${Date.now()}`,
            }
          : {}),
      };

      const result = await createOrderAction(orderData, token!);
      if (result.success) {
        clearCart();
        toast.success("Pedido creado correctamente", {
          description: "Una vez creado, no se podrá cancelar.",
          position: "top-center",
          duration: 8000,
          closeButton: true,
        });
        // Mostrar el total real de la orden (suma), sin redondeo por billetes.
        const confirmationAmount = totalConverted;
        router.push(
          `/order-confirmation?orderId=${result.orderId}&paymentMethod=${selectedOption.kind}&currency=${selectedCurrency.code}&amount=${confirmationAmount}&receipt=${selectedOption.requiresReceipt ? 1 : 0}`,
        );
      } else {
        toast.error(result.error || "Error al crear la orden.");
        setIsProcessing(false);
        processingRef.current = false;
      }
    } catch (error) {
      console.error(error);
      toast.error("Ocurrió un error al procesar tu orden.");
      setIsProcessing(false);
      processingRef.current = false;
    }
  };

  const isLoading =
    authLoading || isLoadingCurrencies || isCheckingAuth || zonesLoading;
  if (isLoading) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <div className="flex min-h-[calc(100vh-4rem)] items-center justify-center">
          <div className="flex flex-col items-center gap-3">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
            <p className="text-sm text-muted-foreground">Cargando…</p>
          </div>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) return null;

  if (items.length === 0) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <main className="container mx-auto max-w-md px-4 py-16">
          <div className="flex flex-col items-center text-center">
            <div className="mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-muted">
              <ShoppingBag className="h-8 w-8 text-muted-foreground" />
            </div>
            <h1 className="mb-2 text-xl font-semibold">Tu carrito está vacío</h1>
            <p className="mb-6 text-sm text-muted-foreground">
              Agrega productos antes de finalizar la compra.
            </p>
            <Button asChild>
              <Link href="/#products">
                Explorar productos <ArrowRight className="ml-2 h-4 w-4" />
              </Link>
            </Button>
          </div>
        </main>
      </div>
    );
  }

  if (activeZones.length === 0) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <main className="container mx-auto max-w-md px-4 py-16">
          <Card className="text-center">
            <CardContent className="pt-6">
              <AlertCircle className="mx-auto mb-3 h-10 w-10 text-amber-500" />
              <h2 className="mb-2 text-lg font-semibold">
                No hay zonas de envío disponibles
              </h2>
              <p className="mb-5 text-sm text-muted-foreground">
                En este momento no tenemos cobertura. Contacta con atención al
                cliente.
              </p>
              <Button asChild variant="outline">
                <Link href="/">Volver a la tienda</Link>
              </Button>
            </CardContent>
          </Card>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <Header />

      <main className="container mx-auto max-w-6xl px-4 pb-28 pt-6 sm:pt-8 lg:pb-12">
        {/* Título */}
        <div className="mb-6 sm:mb-8">
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Finalizar compra
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Completa los datos para recibir tus productos.
          </p>
        </div>

        <div className="grid gap-6 lg:grid-cols-[1fr_360px] lg:gap-8">
          {/* Columna izquierda — formulario */}
          <form onSubmit={requestConfirmation} className="min-w-0 space-y-5">
            {/* 1. Entrega */}
            <Section
              step={1}
              title="Entrega"
              description="Indica dónde quieres recibir tu pedido"
            >
              <div className="space-y-5">
                <div className="space-y-2">
                  <Label htmlFor="deliveryZone">
                    Zona de envío <span className="text-destructive">*</span>
                  </Label>
                  <Select
                    value={selectedZoneId}
                    onValueChange={(v) => {
                      setSelectedZoneId(v);
                      clearFieldError("zone");
                    }}
                  >
                    <SelectTrigger
                      id="deliveryZone"
                      ref={zoneRef}
                      className={`h-11 ${
                        fieldErrors.zone
                          ? "border-destructive focus:ring-destructive"
                          : ""
                      }`}
                    >
                      <SelectValue placeholder="Selecciona una zona" />
                    </SelectTrigger>
                    <SelectContent>
                      {activeZones.map((z) => (
                        <SelectItem key={z.id} value={z.id}>
                          {z.name} 
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {fieldErrors.zone ? (
                    <p className="flex items-center gap-1 text-xs text-destructive">
                      <AlertCircle className="h-3 w-3" /> {fieldErrors.zone}
                    </p>
                  ) : selectedZone ? (
                    <p className="text-xs text-muted-foreground">
                      Tiempo estimado: {selectedZone.estimatedTime}
                    </p>
                  ) : (
                    <p className="text-xs text-muted-foreground">
                      Incorporamos nuevas zonas constantemente.
                    </p>
                  )}
                </div>

                {addresses.length > 0 && (
                  <div className="space-y-2">
                    <Label className="text-xs text-muted-foreground">
                      Direcciones guardadas
                    </Label>
                    <div className="flex flex-wrap gap-2">
                      {addresses.map((d) => (
                        <SavedChip
                          key={d.id}
                          label={d.alias}
                          sublabel={d.zone || undefined}
                          active={d.id === selectedAddressId}
                          onUse={() => handleUseAddress(d)}
                          onDelete={() => handleDeleteAddress(d.id)}
                        />
                      ))}
                    </div>
                  </div>
                )}

                <div className="space-y-2">
                  <Label htmlFor="address">
                    Dirección <span className="text-destructive">*</span>
                  </Label>
                  <div className="relative">
                    <MapPin className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      id="address"
                      ref={addressRef}
                      placeholder="Calle, número, entre calles, reparto"
                      className={`h-11 pl-10 ${
                        touchedFields.address && fieldErrors.address
                          ? "border-destructive focus-visible:ring-destructive"
                          : ""
                      }`}
                      value={address}
                      onChange={(e) => {
                        setAddress(e.target.value);
                        if (fieldErrors.address) clearFieldError("address");
                      }}
                      onBlur={() => {
                        markTouched("address");
                        validateField("address", address);
                      }}
                      required
                    />
                  </div>
                  {touchedFields.address && fieldErrors.address && (
                    <p className="flex items-center gap-1 text-xs text-destructive">
                      <AlertCircle className="h-3 w-3" /> {fieldErrors.address}
                    </p>
                  )}
                </div>

                {/* Franja de entrega: obligatoria, se guarda con el pedido */}
                <div className="space-y-2">
                  <Label id="delivery-slot-label">
                    Franja de entrega <span className="text-destructive">*</span>
                  </Label>
                  <RadioGroup
                    aria-labelledby="delivery-slot-label"
                    value={deliverySlot}
                    onValueChange={(v) => {
                      setDeliverySlot(v);
                      clearFieldError("slot");
                    }}
                    className="grid grid-cols-2 gap-2.5"
                  >
                    {DELIVERY_SLOTS.map((slot) => {
                      const inputId = `delivery-slot-${slot.value}`;
                      const selected = deliverySlot === slot.value;
                      return (
                        <label
                          key={slot.value}
                          htmlFor={inputId}
                          className={`relative flex cursor-pointer items-start gap-2.5 rounded-lg border p-3 transition-colors focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2 ${
                            selected
                              ? "border-primary bg-primary/5 ring-1 ring-primary/30"
                              : "border-border hover:border-primary/40 hover:bg-muted/30"
                          }`}
                        >
                          <RadioGroupItem
                            id={inputId}
                            value={slot.value}
                            className="sr-only"
                          />
                          <span
                            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-muted/60 ${
                              selected ? "text-primary" : "text-muted-foreground"
                            }`}
                          >
                            <Clock className="h-4 w-4" />
                          </span>
                          <span className="flex min-w-0 flex-col">
                            <span className="text-sm font-semibold leading-tight">
                              {slot.label}
                            </span>
                            <span className="text-xs text-muted-foreground">
                              {slot.hint}
                            </span>
                          </span>
                        </label>
                      );
                    })}
                  </RadioGroup>
                  {fieldErrors.slot ? (
                    <p className="flex items-center gap-1 text-xs text-destructive">
                      <AlertCircle className="h-3 w-3" /> {fieldErrors.slot}
                    </p>
                  ) : deliverySlot ? (
                    <p className="text-xs text-muted-foreground">
                      Entregamos tu pedido en la franja de{" "}
                      {deliverySlotLabel(deliverySlot).toLowerCase()}.
                    </p>
                  ) : (
                    <p className="text-xs text-muted-foreground">
                      Elige cuándo prefieres recibir tu pedido.
                    </p>
                  )}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="deliveryNotes">Notas para la entrega</Label>
                  <Textarea
                    id="deliveryNotes"
                    placeholder="Instrucciones, referencias, horario preferido…"
                    className="min-h-[72px]"
                    value={deliveryNotes}
                    onChange={(e) => setDeliveryNotes(e.target.value)}
                  />
                </div>

                {/* Guardar dirección (con su propio campo dirección, sincronizado) */}
                <div className="rounded-lg border border-dashed bg-muted/30 p-3">
                  <label className="flex cursor-pointer items-center gap-2 text-sm">
                    <Checkbox
                      checked={saveAddress}
                      onCheckedChange={(v) => setSaveAddress(v === true)}
                    />
                    <Bookmark className="h-3.5 w-3.5 text-muted-foreground" />
                    <span>Guardar esta dirección para futuros pedidos</span>
                  </label>

                  {saveAddress && (
                    <div className="mt-3 space-y-3">
                      {/* Campo dirección dentro del sub-formulario */}
                      <div className="space-y-1.5">
                        <Label
                          htmlFor="saveAddressInput"
                          className="text-xs font-normal text-muted-foreground"
                        >
                          Dirección
                        </Label>
                        <div className="relative">
                          <MapPin className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                          <Input
                            id="saveAddressInput"
                            placeholder="Calle, número, entre calles, reparto"
                            className="h-10 pl-10"
                            value={address}
                            onChange={(e) => {
                              setAddress(e.target.value);
                              if (fieldErrors.address)
                                clearFieldError("address");
                            }}
                          />
                        </div>
                      </div>

                      <div className="grid gap-3 sm:grid-cols-2">
                        <div className="space-y-1.5">
                          <Label
                            htmlFor="addressAlias"
                            className="text-xs font-normal text-muted-foreground"
                          >
                            Alias
                          </Label>
                          <Input
                            id="addressAlias"
                            placeholder="Ej: casa"
                            value={alias}
                            onChange={(e) => setAlias(e.target.value)}
                            className="h-10"
                          />
                        </div>
                        <div className="space-y-1.5">
                          <Label
                            htmlFor="addressZone"
                            className="text-xs font-normal text-muted-foreground"
                          >
                            Zona
                          </Label>
                          <Input
                            id="addressZone"
                            placeholder="Ej: Distrito"
                            value={zone}
                            onChange={(e) => setZone(e.target.value)}
                            className="h-10"
                          />
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <Label
                          htmlFor="saveAddressNotes"
                          className="text-xs font-normal text-muted-foreground"
                        >
                          Notas para la entrega
                        </Label>
                        <Textarea
                          id="saveAddressNotes"
                          placeholder="Instrucciones, referencias, horario preferido…"
                          className="min-h-[60px]"
                          value={deliveryNotes}
                          onChange={(e) => setDeliveryNotes(e.target.value)}
                        />
                      </div>

                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        className="w-full"
                        onClick={handleSaveAddress}
                        disabled={savingAddress || !address.trim()}
                      >
                        {savingAddress ? (
                          <Loader2 className="mr-1 h-4 w-4 animate-spin" />
                        ) : (
                          <Bookmark className="mr-1 h-4 w-4" />
                        )}
                        {savingAddress ? "Guardando…" : "Guardar dirección"}
                      </Button>
                    </div>
                  )}
                </div>
              </div>
            </Section>

            {/* 2. Contacto */}
            <Section
              step={2}
              title="Contacto"
              description="Datos de quien recibe el pedido"
            >
              <div className="space-y-5">
                {beneficiarios.length > 0 && (
                  <div className="space-y-2">
                    <Label className="text-xs text-muted-foreground">
                      Contactos guardados
                    </Label>
                    <div className="flex flex-wrap gap-2">
                      {beneficiarios.map((b) => (
                        <SavedChip
                          key={b.id}
                          label={b.fullName}
                          sublabel={
                            b.carnet ? `${b.phone} · ${b.carnet}` : b.phone
                          }
                          onUse={() => {
                            setFormData({
                              ...formData,
                              name: b.fullName,
                              phone: b.phone,
                              carnet: b.carnet || "",
                            });
                            clearFieldError("name");
                            clearFieldError("phone");
                            clearFieldError("carnet");
                          }}
                          onDelete={() => handleDeleteBeneficiary(b.id)}
                        />
                      ))}
                    </div>
                  </div>
                )}

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="contactName">
                      Nombre completo{" "}
                      <span className="text-destructive">*</span>
                    </Label>
                    <div className="relative">
                      <User className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                      <Input
                        id="contactName"
                        ref={nameRef}
                        className={`h-11 pl-10 ${
                          touchedFields.name && fieldErrors.name
                            ? "border-destructive focus-visible:ring-destructive"
                            : ""
                        }`}
                        value={formData.name}
                        onChange={(e) => {
                          setFormData({ ...formData, name: e.target.value });
                          if (fieldErrors.name) clearFieldError("name");
                        }}
                        onBlur={() => {
                          markTouched("name");
                          validateField("name", formData.name);
                        }}
                      />
                    </div>
                    {touchedFields.name && fieldErrors.name && (
                      <p className="flex items-center gap-1 text-xs text-destructive">
                        <AlertCircle className="h-3 w-3" /> {fieldErrors.name}
                      </p>
                    )}
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="contactPhone">
                      Teléfono <span className="text-destructive">*</span>
                    </Label>
                    <div className="relative">
                      <Phone className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                      <Input
                        id="contactPhone"
                        ref={phoneRef}
                        type="tel"
                        className={`h-11 pl-10 ${
                          touchedFields.phone && fieldErrors.phone
                            ? "border-destructive focus-visible:ring-destructive"
                            : ""
                        }`}
                        value={formData.phone}
                        onChange={(e) => {
                          setFormData({ ...formData, phone: e.target.value });
                          if (fieldErrors.phone) clearFieldError("phone");
                        }}
                        onBlur={() => {
                          markTouched("phone");
                          validateField("phone", formData.phone);
                        }}
                      />
                    </div>
                    {touchedFields.phone && fieldErrors.phone && (
                      <p className="flex items-center gap-1 text-xs text-destructive">
                        <AlertCircle className="h-3 w-3" /> {fieldErrors.phone}
                      </p>
                    )}
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="contactCarnet">
                    Carnet de identidad{" "}
                    <span className="text-destructive">*</span>
                  </Label>
                  <div className="relative">
                    <IdCard className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      id="contactCarnet"
                      ref={carnetRef}
                      inputMode="numeric"
                      placeholder="11 dígitos"
                      className={`h-11 pl-10 ${
                        touchedFields.carnet && fieldErrors.carnet
                          ? "border-destructive focus-visible:ring-destructive"
                          : ""
                      }`}
                      value={formData.carnet}
                      onChange={(e) => {
                        const digits = e.target.value
                          .replace(/\D/g, "")
                          .slice(0, 11);
                        setFormData({ ...formData, carnet: digits });
                        if (fieldErrors.carnet) clearFieldError("carnet");
                      }}
                      onBlur={() => {
                        markTouched("carnet");
                        validateField("carnet", formData.carnet);
                      }}
                    />
                  </div>
                  {touchedFields.carnet && fieldErrors.carnet && (
                    <p className="flex items-center gap-1 text-xs text-destructive">
                      <AlertCircle className="h-3 w-3" /> {fieldErrors.carnet}
                    </p>
                  )}
                </div>

                <label className="flex cursor-pointer items-center gap-2 text-sm">
                  <Checkbox
                    checked={saveContact}
                    onCheckedChange={(v) => {
                      const checked = v === true;
                      setSaveContact(checked);
                      if (checked) handleSaveBeneficiary();
                    }}
                    disabled={
                      savingBeneficiary || !formData.name || !formData.phone
                    }
                  />
                  <span className="text-muted-foreground">
                    Guardar este contacto para futuros pedidos
                  </span>
                  {savingBeneficiary && (
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-muted-foreground" />
                  )}
                </label>
              </div>
            </Section>

            {/* 3. Pago */}
            <Section
              step={3}
              title="Pago"
              description="Elige cómo quieres pagar"
            >
              <div className="space-y-5">
                <div className="space-y-2">
                  <Label id="payment-method-label">Forma de pago</Label>
                  {paymentOptions.length === 0 && (
                    <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-400">
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                      <p>
                        No hay formas de pago disponibles ahora mismo. Contacta
                        con la tienda.
                      </p>
                    </div>
                  )}
                  <RadioGroup
                    aria-labelledby="payment-method-label"
                    value={selectedMethodId}
                    onValueChange={handleOptionChange}
                    className={`grid grid-cols-2 gap-2.5 sm:grid-cols-4 ${
                      paymentOptions.length === 0 ? "hidden" : ""
                    }`}
                  >
                    {paymentOptions.map((option) => {
                      const inputId = `payment-${option.id.replace(":", "-")}`;
                      const isSelected =
                        selectedMethodId === option.id && option.available;
                      return (
                        <label
                          key={option.id}
                          htmlFor={inputId}
                          className={`relative flex cursor-pointer items-start gap-2.5 rounded-lg border p-3 transition-colors focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2 ${
                            isSelected
                              ? "border-primary bg-primary/5 ring-1 ring-primary/30"
                              : option.available
                                ? "border-border hover:border-primary/40 hover:bg-muted/30"
                                : "border-border bg-muted/20"
                          } ${
                            option.available
                              ? ""
                              : "cursor-not-allowed hover:border-border hover:bg-muted/20"
                          }`}
                        >
                          <RadioGroupItem
                            id={inputId}
                            value={option.id}
                            disabled={!option.available}
                            className="sr-only"
                          />
                          <span
                            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-muted/60 ${
                              option.available ? "" : "opacity-60"
                            }`}
                          >
                            {option.logo ? (
                              <img
                                src={option.logo}
                                alt=""
                                className="h-5 w-5 object-contain"
                              />
                            ) : option.kind === "cash" ? (
                              <Banknote className="h-4 w-4 text-primary" />
                            ) : (
                              <Building2 className="h-4 w-4 text-primary" />
                            )}
                          </span>
                          <span className="flex min-w-0 flex-col">
                            <span
                              className={`truncate text-sm font-semibold leading-tight ${
                                option.available ? "" : "text-muted-foreground"
                              }`}
                            >
                              {option.label}
                            </span>
                            <span className="truncate text-xs text-muted-foreground">
                              {option.subtitle}
                            </span>
                            {!option.available && (
                              <span className="mt-1 flex items-start gap-1 text-xs text-amber-700 dark:text-amber-500">
                                <AlertCircle className="mt-0.5 h-3 w-3 shrink-0" />
                                {option.reason}
                              </span>
                            )}
                          </span>
                        </label>
                      );
                    })}
                  </RadioGroup>
                  {fieldErrors.payment && (
                    <p className="flex items-center gap-1 text-xs text-destructive">
                      <AlertCircle className="h-3 w-3" /> {fieldErrors.payment}
                    </p>
                  )}
                  {/* {rateHint && (
                    <p className="text-xs text-muted-foreground">{rateHint}</p>
                  )} */}
                
                </div>

                {selectedOption?.available && (
                  <div className="rounded-lg border bg-muted/30 p-4">
                    {selectedOption.kind === "cash" && (
                      <div>
                        <p className="text-xs text-muted-foreground">
                          Total a pagar en efectivo
                        </p>
                        <p className="mt-1 text-2xl font-bold text-primary">
                          {selectedCurrency?.symbol}{" "}
                          {totalConverted.toFixed(2)}{" "}
                          <span className="text-base font-medium">
                            {selectedCurrency?.code}
                          </span>
                        </p>

                          {selectedCurrency?.code === "CUP" &&
                    saving.savingCup > 0 &&
                    usdCurrency &&
                    paymentOptions.some(
                      (o) => o.available && o.currencyCode === "USD",
                    ) && (
                      <SavingHint
                        className="mt-1"
                        currencyCode="USD"
                        currencySymbol={usdCurrency.symbol}
                        amount={usdTotal}
                        savingCup={saving.savingCup}
                        savingPct={saving.savingPct}
                        actionLabel="Ver en USD"
                        onAction={switchToUsd}
                      />
                    )}

                      </div>
                    )}

                    {selectedOption.kind === "transfer" && (
                      <div className="space-y-4">
                        <div className="min-w-0 rounded-lg border bg-background p-3.5 text-sm">
                          {selectedOption.accountNumber && (
                            <div className="flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between sm:gap-2">
                              <span className="shrink-0 text-muted-foreground">
                                Nº de cuenta
                              </span>
                              <div className="flex min-w-0 items-start gap-1.5 sm:justify-end">
                                <span className="min-w-0 break-all font-mono text-xs leading-5 sm:text-right sm:text-sm">
                                  {selectedOption.accountNumber}
                                </span>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  className="h-11 w-11 shrink-0 px-0 sm:h-7 sm:w-auto sm:px-2"
                                  aria-label="Copiar número de cuenta"
                                  title="Copiar número de cuenta"
                                  onClick={() =>
                                    copyToClipboard(
                                      selectedOption.accountNumber!,
                                      "Número de cuenta",
                                    )
                                  }
                                >
                                  <Copy className="h-4 w-4 sm:h-3 sm:w-3" />
                                </Button>
                              </div>
                            </div>
                          )}
                          {selectedOption.accountType && (
                            <div className="mt-1.5 flex items-start justify-between gap-3">
                              <span className="shrink-0 text-muted-foreground">
                                Tipo
                              </span>
                              <span className="min-w-0 break-words text-right">
                                {selectedOption.accountType}
                              </span>
                            </div>
                          )}
                          {selectedOption.owner && (
                            <div className="mt-1.5">
                              <span className="text-muted-foreground">
                                Titular
                              </span>
                              <div className="mt-0.5 flex min-w-0 items-start justify-between gap-2">
                                <span className="min-w-0 break-words">
                                  {selectedOption.owner}
                                </span>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  className="h-11 w-11 shrink-0 px-0 sm:h-7 sm:w-auto sm:px-2"
                                  aria-label="Copiar nombre del titular"
                                  title="Copiar nombre del titular"
                                  onClick={() =>
                                    copyToClipboard(
                                      selectedOption.owner!,
                                      "Nombre del titular",
                                    )
                                  }
                                >
                                  <Copy className="h-4 w-4 sm:h-3 sm:w-3" />
                                </Button>
                              </div>
                            </div>
                          )}
                          {selectedOption.instructions && (
                            <p className="mt-2.5 border-t pt-2.5 text-xs leading-relaxed text-muted-foreground">
                              {selectedOption.instructions}
                            </p>
                          )}
                        </div>

                            <div className="rounded-lg border border-primary/20 bg-primary/5 p-3">
                              <p className="text-xs text-muted-foreground">
                                Monto a transferir
                              </p>
                              <p className="text-xl font-bold text-primary">
                                {selectedCurrency?.symbol}{" "}
                                {totalConverted.toFixed(2)}{" "}
                                <span className="text-sm font-medium">
                                  {selectedCurrency?.code}
                                </span>
                              </p>
                            </div>

                            {selectedOption.requiresReceipt && (
                            <div
                              ref={receiptRef}
                              tabIndex={-1}
                              className="space-y-2 outline-none"
                            >
                              <Label className="text-xs">
                                Comprobante{" "}
                                <span className="text-destructive">*</span>
                              </Label>
                              {receiptUrl ? (
                                <div className="flex items-center gap-3 rounded-lg border border-green-200 bg-green-50 p-3 dark:border-green-500/30 dark:bg-green-500/10">
                                  <a
                                    href={receiptUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    aria-label="Abrir comprobante"
                                    className="h-14 w-14 shrink-0 overflow-hidden rounded-md border border-green-200 bg-white dark:border-green-500/30"
                                  >
                                    {receiptIsImage ? (
                                      <img
                                        src={receiptUrl}
                                        alt=""
                                        className="h-full w-full object-contain"
                                      />
                                    ) : (
                                      <span className="flex h-full w-full flex-col items-center justify-center gap-0.5 text-muted-foreground">
                                        <FileText
                                          className="h-5 w-5"
                                          aria-hidden="true"
                                        />
                                        <span className="text-[10px] font-medium">
                                          PDF
                                        </span>
                                      </span>
                                    )}
                                  </a>
                                  <div className="flex min-w-0 flex-1 flex-col gap-1 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
                                    <div className="flex min-w-0 items-center gap-1.5 text-green-700 dark:text-green-400">
                                      <CheckCircle2 className="h-4 w-4 shrink-0" />
                                      <span className="truncate text-sm">
                                        {receiptName || "Comprobante subido"}
                                      </span>
                                    </div>
                                    <div className="flex shrink-0 items-center gap-3">
                                      <a
                                        href={receiptUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="text-xs text-primary underline"
                                      >
                                        Ver
                                      </a>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setReceiptUrl("");
                                          setReceiptName("");
                                          setReceiptIsImage(false);
                                          setReceiptUploadError("");
                                          clearFieldError("receipt");
                                        }}
                                        className="flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground hover:text-destructive"
                                        aria-label="Quitar comprobante"
                                      >
                                        <X className="h-3.5 w-3.5" />
                                      </button>
                                    </div>
                                  </div>
                                </div>
                              ) : (
                                <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed bg-background p-5 text-center transition-colors hover:border-primary/40 hover:bg-muted/30">
                                  {uploading ? (
                                    <Loader2
                                      className="h-5 w-5 animate-spin text-primary"
                                      aria-hidden="true"
                                    />
                                  ) : (
                                    <UploadCloud
                                      className="h-5 w-5 text-muted-foreground"
                                      aria-hidden="true"
                                    />
                                  )}
                                  <span className="text-xs text-muted-foreground">
                                    {uploading
                                      ? "Subiendo comprobante…"
                                      : "Imagen o PDF · máx. 5 MB"}
                                  </span>
                                  <input
                                    ref={receiptInputRef}
                                    type="file"
                                    accept="image/jpeg,image/png,image/webp,image/gif,application/pdf"
                                    className="hidden"
                                    onChange={handleReceiptUpload}
                                    disabled={uploading}
                                    aria-describedby={
                                      receiptUploadError
                                        ? "receipt-upload-error"
                                        : undefined
                                    }
                                    aria-invalid={Boolean(receiptUploadError)}
                                  />
                                </label>
                              )}
                              {receiptUploadError && (
                                <div
                                  id="receipt-upload-error"
                                  role="alert"
                                  className="flex items-start gap-2.5 rounded-lg border border-destructive/25 bg-destructive/5 p-3"
                                >
                                  <AlertCircle
                                    className="mt-0.5 h-4 w-4 shrink-0 text-destructive"
                                    aria-hidden="true"
                                  />
                                  <div className="min-w-0 flex-1">
                                    <p className="text-sm font-medium text-destructive">
                                      No se pudo subir el comprobante
                                    </p>
                                    <p className="mt-0.5 text-xs leading-relaxed text-destructive">
                                      {receiptUploadError}
                                    </p>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        receiptInputRef.current?.click()
                                      }
                                      disabled={uploading}
                                      className="mt-2 inline-flex min-h-8 items-center rounded-sm text-xs font-medium text-destructive underline decoration-destructive/40 underline-offset-4 transition-colors hover:decoration-destructive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-destructive/40 disabled:pointer-events-none disabled:opacity-50"
                                    >
                                      Elegir otro archivo
                                    </button>
                                  </div>
                                </div>
                              )}
                              {fieldErrors.receipt && !receiptUploadError && (
                                <p className="flex items-center gap-1 text-xs text-destructive">
                                  <AlertCircle className="h-3 w-3" />{" "}
                                  {fieldErrors.receipt}
                                </p>
                              )}
                            </div>
                            )}

                            <div className="space-y-2">
                              <Label className="text-xs">
                                Referencia (opcional)
                              </Label>
                              <Input
                                placeholder="Ej: Pedido de tu carrito"
                                value={reference}
                                onChange={(e) => setReference(e.target.value)}
                                className="h-10"
                              />
                            </div>

                            <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
                              <BadgeCheck className="mt-0.5 h-3 w-3 shrink-0 text-green-600" />
                              {selectedOption.requiresReceipt
                                ? "Transfiere el monto exacto. Tu pedido se confirma al validar el comprobante."
                                : "Transfiere el monto exacto. Tu pedido se confirma al validar el pago."}
                            </p>
                      </div>
                    )}
                  </div>
                )}

                {/* {currencies.length > 1 && totalBase > 0 && (
                  <div className="rounded-lg border bg-muted/20 p-3">
                    <p className="mb-2 text-xs text-muted-foreground">
                      Precio en otras monedas
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {currencies
                        .filter((c) => c.id !== selectedCurrency?.id)
                        .map((c) => {
                          // Importe real de esa moneda: en CUP se cobra con
                          // margen, en el resto de monedas sin margen.
                          const base =
                            c.code === "CUP"
                              ? saving.totalWithMarginCup
                              : saving.totalWithoutMarginCup;
                          const converted = cupCurrency
                            ? Math.round(
                                (base / cupCurrency.exchangeRate) *
                                  c.exchangeRate *
                                  100,
                              ) / 100
                            : base;
                          return (
                            <div
                              key={c.id}
                              className="rounded-md bg-background px-2.5 py-1 text-xs"
                            >
                              <span className="text-muted-foreground">
                                {c.code}:{" "}
                              </span>
                              <span className="font-semibold">
                                {c.symbol}
                                {converted.toFixed(2)}
                              </span>
                            </div>
                          );
                        })}
                    </div>
                    {selectedCurrency?.code === "CUP" && saving.savingCup > 0 && (
                      <SavingHint
                        className="mt-2"
                        currencyCode="USD"
                        currencySymbol={usdCurrency?.symbol || "$"}
                        amount={usdTotal}
                        savingCup={saving.savingCup}
                        savingPct={saving.savingPct}
                        showAmount={false}
                      />
                    )}
                  </div>
                )} */}
              </div>
            </Section>
          </form>

          {/* Columna derecha — resumen */}
          <aside className="lg:sticky lg:top-20 lg:h-fit">
            <div className="rounded-xl border bg-card">
              <div className="border-b px-4 py-3 sm:px-5">
                <h2 className="flex items-center gap-2 text-sm font-semibold">
                  <ShoppingBag className="h-4 w-4 text-primary" />
                  Resumen del pedido
                </h2>
              </div>

              <div className="max-h-64 space-y-3 overflow-y-auto px-4 py-4 sm:px-5">
                {items.map((item) => {
                  const priceConv = convertAmount(itemDisplayCup(item));
                  const totalConv = priceConv * item.quantity;
                  return (
                    <div key={item.product.id} className="flex gap-3">
                      <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-md bg-muted">
                        <ProductImage
                          image={item.product.image}
                          alt={item.product.name}
                          width={128}
                          sizes="56px"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="line-clamp-1 flex items-center gap-1.5 text-sm font-medium">
                          {item.product.name}
                          {item.offer && (
                            <span className="inline-flex items-center rounded-full bg-primary/10 px-1.5 py-0.5 text-[10px] font-medium text-primary">
                              Oferta
                            </span>
                          )}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          × {item.quantity}
                        </p>
                        <p className="mt-0.5 text-sm font-semibold">
                          {selectedCurrency?.symbol}
                          {totalConv.toFixed(2)}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="space-y-2.5 border-t px-4 py-4 sm:px-5">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Subtotal</span>
                  <span>
                    {selectedCurrency?.symbol}
                    {subtotalConverted.toFixed(2)}
                  </span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="flex items-center gap-1.5 text-muted-foreground">
                    <Truck className="h-3.5 w-3.5" /> Envío
                  </span>
                  {isFreeShipping ? (
                    <span className="font-semibold text-emerald-600">Gratis</span>
                  ) : (
                    <span>
                      {selectedZone
                        ? `${selectedCurrency?.symbol}${deliveryFeeConverted.toFixed(2)}`
                        : "—"}
                    </span>
                  )}
                </div>
                {freeShippingMin > 0 && !isFreeShipping && (
                  <p className="text-sm text-muted-foreground">
                    Envío gratis a partir de{" "}
                    <span className="font-semibold">
                      {selectedCurrency?.symbol}
                      {convertAmount(freeShippingMin).toFixed(2)}
                    </span>{" "}
                    {selectedCurrency?.code}
                  </p>
                )}
                {freeShippingMin > 0 && isFreeShipping && (
                  <p className="text-sm font-semibold text-emerald-600">¡Tienes envío gratis!</p>
                )}


                <div className="flex items-baseline justify-between border-t pt-3">
                  <span className="text-sm font-semibold">Total</span>
                  <span className="text-xl font-bold text-primary">
                    {selectedCurrency?.symbol}
                    {totalConverted.toFixed(2)}{" "}
                    <span className="text-sm font-medium">
                      {selectedCurrency?.code}
                    </span>
                  </span>
                </div>


                {cupCurrency && selectedCurrency?.code !== "CUP" && (
                  <div className="flex justify-between text-xs text-muted-foreground">
                    <span>En {cupCurrency.code} serían</span>
                    <span className="flex items-center gap-1.5">
                      {cupCompare.savingCup > 0 && (
                        <span className="line-through">
                          {cupCurrency.symbol}
                          {cupCompare.totalWithMarginCup.toFixed(2)}
                        </span>
                      )}
                      <span className={cupCompare.savingCup > 0 ? "font-semibold text-foreground" : ""}>
                        {cupCurrency.symbol}
                        {cupCompare.totalWithoutMarginCup.toFixed(2)}
                      </span>
                    </span>
                  </div>
                )}
                {selectedCurrency?.code === "CUP" && saving.savingCup > 0 && usdCurrency && (
                  <SavingHint
                    className="mt-2"
                    currencyCode="USD"
                    currencySymbol={usdCurrency.symbol}
                    amount={usdTotal}
                    savingCup={saving.savingCup}
                    savingPct={saving.savingPct}
                    actionLabel="Ver en USD"
                    onAction={switchToUsd}
                  />
                )}
              </div>

              {address && (
                <div className="border-t px-4 py-3 sm:px-5">
                  <p className="flex items-center gap-1 text-xs text-muted-foreground">
                    <MapPin className="h-3 w-3" /> Entregar en
                  </p>
                  <p className="mt-0.5 line-clamp-2 text-sm">{address}</p>
                  {deliverySlot && (
                    <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
                      <Clock className="h-3 w-3" /> Franja:{" "}
                      <span className="font-medium text-foreground">
                        {deliverySlotLabel(deliverySlot)}
                      </span>
                    </p>
                  )}
                </div>
              )}

              <div className="hidden border-t px-4 py-4 sm:px-5 lg:block">
                <Button
                  className="min-h-[44px] w-full gap-2"
                  size="lg"
                  onClick={requestConfirmation}
                  disabled={isProcessing || !selectedOption?.available}
                >
                  {isProcessing ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" /> Procesando…
                    </>
                  ) : (
                    <>
                      Confirmar pedido <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </Button>

                <div className="mt-3 flex justify-center gap-3 text-[10px] text-muted-foreground">
                  <span className="flex items-center gap-1">
                    <Shield className="h-3 w-3" /> Pago seguro
                  </span>
                  <span className="flex items-center gap-1">
                    <Truck className="h-3 w-3" /> Entregas máx. en 48h
                  </span>
                </div>
              </div>
            </div>
          </aside>
        </div>
      </main>

      {/* Barra inferior fija en móvil */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t bg-background/95 backdrop-blur lg:hidden">
        <div className="container mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
          <div className="min-w-0">
            <p className="text-xs text-muted-foreground">Total</p>
            <p className="truncate text-lg font-bold text-primary">
              {selectedCurrency?.symbol}
              {totalConverted.toFixed(2)}{" "}
              <span className="text-xs font-medium">
                {selectedCurrency?.code}
              </span>
            </p>
          </div>
          <Button
            className="min-h-[44px] shrink-0 gap-2"
            size="lg"
            onClick={requestConfirmation}
            disabled={isProcessing || !selectedOption?.available}
          >
            {isProcessing ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" /> Procesando…
              </>
            ) : (
              <>
                Confirmar <ArrowRight className="h-4 w-4" />
              </>
            )}
          </Button>
        </div>
      </div>

      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Confirmar pedido?</AlertDialogTitle>
            <AlertDialogDescription>
              Una vez confirmado el pedido, no será posible cancelarlo, ya que a partir de ese momento comenzamos a asignar todos nuestros recursos para garantizar una entrega con la mejor calidad posible
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={() => void handleSubmit()}>
              Confirmar pedido
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}