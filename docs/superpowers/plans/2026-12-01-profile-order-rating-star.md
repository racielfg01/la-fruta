# Valoración de entrega desde el historial de /perfil — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Añadir un botón de estrella junto a cada orden en el historial de `/perfil` que abra un modal propio para valorar la entrega, y retirar la sección de valoración del modal de detalles compartido.

**Architecture:** Extraer el formulario de valoración de `OrderDetailDialog` a un componente propio `OrderRatingDialog`, reutilizando `canRateDelivery` y `rateDeliveryAction`. `OrderDetailDialog` pierde las props y el estado de valoración y deja de renderizar esa sección. La página `/perfil` pasa a tener dos diálogos controlados: el de detalles (solo consulta) y el nuevo de valoración, con un botón icono de estrella por orden que impide abrir el de detalles al hacer clic.

**Tech Stack:** Next.js 16 (App Router, cliente), React 19, Radix Dialog (`@radix-ui/react-dialog`), Tailwind 4, lucide-react, Vitest 5, TypeScript 5.7.

**Spec:** conversación con el usuario: valoración movida al modal de la estrella, con crear y editar.

## Global Constraints

- No añadir dependencias: usar Radix, lucide y shadcn ya presentes.
- Mantener `rateDeliveryAction`, `canRateDelivery` y `validateDeliveryRating` sin cambios de firma.
- La tarjeta completa sigue abriendo detalles; la estrella debe abrir solo el modal de valoración mediante `stopPropagation`.
- La valoración sigue guardándose con el mismo mensaje de error y el mismo recálculo de `loadOrders()` tras guardar.
- El modal de detalles compartido con admin queda sin sección de valoración para todos sus callers.
- Idioma y textos en español, acorde al resto de `/perfil`.

## Review Focus

- Orden no entregada o fuera de la ventana de 72 h: la estrella no debe abrir un formulario que luego falle; mostrar estado no disponible con el mismo criterio de `canRateDelivery`. → Task 2, test de ventana ya existente y comprobación en el diálogo.
- Orden ya valorada: debe poder editarse desde la estrella, precargando estrellas y comentario. → Task 2, test de precarga y reset.
- Clic en la estrella dentro de la tarjeta-botón: no debe abrir el modal de detalles. → Task 3, `stopPropagation` en el handler.
- Guardado inválido (0 estrellas, comentario vacío o mayor de 500): botón deshabilitado y el servidor sigue validando. → Task 2, tests de `validateDeliveryRating` existentes más estado del botón.
- Cerrar y reabrir el modal en otra orden: no arrastrar estrellas ni comentario de la orden anterior. → Task 2, reset por `order?.id`.

---

### Task 1: Extraer la valoración de OrderDetailDialog

**Files:**
- Modify: `components/order-detail-dialog.tsx`
- Test: `lib/order-ratings.test.ts`

**Interfaces:**
- Consumes: `canRateDelivery`, `deliveryRatingHoursLeft` de `@/lib/order-ratings`; `Order` de `@/lib/admin-store`.
- Produces: `OrderDetailDialog` sin la prop `onRateDelivery` y sin la sección «Valoración de la entrega».

- [ ] **Step 1: Añadir test de regresión de la ventana de valoración**

En `lib/order-ratings.test.ts`, añadir un caso que verifique que `canRateDelivery` con `status: "delivered"`, `deliveryRating: 0` y `deliveredAt` hace 1 hora devuelve `true`, y con `deliveredAt` hace 73 horas devuelve `false`.

- [ ] **Step 2: Ejecutar el test para confirmar que pasa**

Run: `pnpm vitest run lib/order-ratings.test.ts`
Expected: PASS

- [ ] **Step 3: Quitar la sección de valoración y su estado del diálogo**

En `components/order-detail-dialog.tsx`: eliminar la prop `onRateDelivery` de `OrderDetailDialogProps`, los estados `stars`, `ratingComment`, `ratingBusy`, `ratingError`, `submittedRating`, `submittedComment`, su `useEffect` de reset, las constantes `savedRating` y `canRate`, la función `submitRating` y el bloque JSX completo de la sección «Valoración de la entrega». Limpiar los imports que queden sin uso: `Star`, `FormEvent`, `deliveryRatingHoursLeft` y `canRateDelivery`; conservar `Textarea` porque sigue usándose en el motivo de cancelación.

- [ ] **Step 4: Verificar tipos y tests**

Run: `pnpm exec tsc --noEmit && pnpm vitest run lib/order-ratings.test.ts`
Expected: PASS sin errores de tipos

- [ ] **Step 5: Commit**

```bash
git add components/order-detail-dialog.tsx lib/order-ratings.test.ts
git commit -m "refactor: quitar valoración del modal de detalles de orden"
```

### Task 2: Crear OrderRatingDialog

**Files:**
- Create: `components/order-rating-dialog.tsx`
- Test: `lib/order-ratings.test.ts`

**Interfaces:**
- Consumes: `Order` de `@/lib/admin-store`; `canRateDelivery`, `deliveryRatingHoursLeft`, `validateDeliveryRating` de `@/lib/order-ratings`; `Dialog*` de `@/components/ui/dialog`; `Button`, `Textarea`, `Star` y `cn`.
- Produces: `OrderRatingDialog({ order, open, onOpenChange, onRateDelivery })`, con `onRateDelivery: (orderId: string, stars: number, comment: string) => Promise<{ success: boolean; error?: string }>`.

- [ ] **Step 1: Añadir tests de validación que el modal debe respetar**

En `lib/order-ratings.test.ts`, verificar: estrellas 0 produce error «Elige entre 1 y 5 estrellas.»; comentario vacío produce error «Escribe cómo fue la entrega.»; comentario de 501 caracteres produce error «Máximo 500 caracteres.»; 4 estrellas con comentario válido devuelve `{ ok: true, value: { stars: 4, comment: "Entrega puntual" } }`.

- [ ] **Step 2: Ejecutar los tests para confirmar que pasan**

Run: `pnpm vitest run lib/order-ratings.test.ts`
Expected: PASS

- [ ] **Step 3: Crear el componente con reset por orden y precarga**

Implementar `components/order-rating-dialog.tsx` con la misma estructura visual que el bloque extraído: cinco botones de estrella `size-11` con `aria-pressed`, `Textarea maxLength={500} rows={3}`, error `role="alert"` y botón «Enviar valoración». Precargar `order.deliveryRating` y `order.deliveryComment` al abrir; resetear estrellas, comentario y error en un `useEffect` dependiente de `[order?.id, open]`. Si `!canRateDelivery(order)` y no hay valoración guardada, mostrar en el cuerpo «Ya no puedes valorar esta entrega.» y no renderizar el formulario. Llamar a `onRateDelivery` y reflejar `result.error`; en éxito cerrar el diálogo con `onOpenChange(false)`.

- [ ] **Step 4: Verificar tipos y tests**

Run: `pnpm exec tsc --noEmit && pnpm vitest run lib/order-ratings.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add components/order-rating-dialog.tsx lib/order-ratings.test.ts
git commit -m "feat: add order rating dialog"
```

### Task 3: Conectar la estrella en /perfil

**Files:**
- Modify: `app/perfil/page.tsx`
- Modify: `components/order-detail-dialog.tsx`

**Interfaces:**
- Consumes: `OrderRatingDialog` de Task 2; el `handleRateDelivery` existente en `/perfil`; `OrderDetailDialog` sin `onRateDelivery` de Task 1.
- Produces: en `/perfil`, los estados `ratingOrder` y `ratingOpen` y el handler que abre el modal de valoración.

- [ ] **Step 1: Añadir imports y estado**

En `app/perfil/page.tsx`: importar `Star` de lucide-react y `OrderRatingDialog`. Añadir `const [ratingOrder, setRatingOrder] = useState<Order | null>(null);` y `const [ratingOpen, setRatingOpen] = useState(false);` junto a los estados `viewingOrder` y `detailOpen`.

- [ ] **Step 2: Añadir el botón estrella dentro de cada tarjeta**

Dentro del botón de la tarjeta en `app/perfil/page.tsx`, añadir un botón hijo con `onClick` que llame a `e.stopPropagation()`, `setRatingOrder(order)` y `setRatingOpen(true)`; `aria-label` con el id corto de la orden; `title="Valorar entrega"`; clases `shrink-0 rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-amber-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring`; icono `<Star className="size-4" aria-hidden="true" />`. Si `Number(order.deliveryRating) >= 1`, añadir `fill-amber-400 text-amber-400` al icono.

- [ ] **Step 3: Montar el diálogo y limpiar el de detalles**

Junto al `OrderDetailDialog` existente en `app/perfil/page.tsx`, añadir `<OrderRatingDialog order={ratingOrder} open={ratingOpen} onOpenChange={setRatingOpen} onRateDelivery={handleRateDelivery} />`. Quitar `onRateDelivery={handleRateDelivery}` del `OrderDetailDialog`.

- [ ] **Step 4: Verificar build, lint y tests**

Run: `pnpm verify`
Expected: PASS

- [ ] **Step 5: Revisión visual en navegador**

Abrir `/perfil` y comprobar que la estrella aparece junto al chevron, que su clic no abre detalles, que el modal abre con estrellas y comentario previos si existen, y que el modal de detalles ya no muestra la sección de valoración.

- [ ] **Step 6: Commit**

```bash
git add app/perfil/page.tsx components/order-detail-dialog.tsx components/order-rating-dialog.tsx
git commit -m "feat: rate delivery from order star in profile history"
```
