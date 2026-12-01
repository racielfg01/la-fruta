---
type: spec
title: Spec — Ofertas solo USD
description: WHAT and WHY for a per-offer flag that shows USD on the storefront and removes CUP payment from any cart containing that offer
tags: [sdd, spec, ofertas, usd, pagos]
timestamp: 2026-12-01T10:30:00Z
topic: sdd
slug: ofertas-solo-usd
status: proposed
---

# Spec — Ofertas solo USD

> Slug: `ofertas-solo-usd` · Status: proposed · Created: 2026-12-01

## Problem & why

Los proveedores de las ofertas ya solo aceptan cobros en USD. Hoy el precio de
una oferta se convierte a la moneda que tenga elegida el cliente (CUP por
defecto) y el checkout permite pagar con cualquier método activo, incluidos los
de CUP. El admin no tiene forma de decir «esta oferta es solo USD» sin editar
código, así que una oferta puede anunciarse en CUP y generar un pedido que el
proveedor no acepta.

## Cost of not building it

El cliente ve un precio en CUP, paga en CUP y el pedido hay que rehacerlo o
cancelarlo fuera de la tienda. Cada corrección es tiempo del admin y una mala
experiencia de compra.

## Cheapest alternative

Dejar las ofertas como están y avisar por fuera que se paga en USD. No escala:
el checkout sigue ofreciendo CUP y el aviso no cambia ni el precio ni el pago.

## Decisions made with the human

- El control es **por oferta**, no global.
- El interruptor nace **activo** en las ofertas nuevas y en las que ya existen.
- La oferta marcada se muestra en USD tanto en `/` como en `/ofertas`.
- Si una oferta marcada entra al carrito, **CUP queda fuera de toda la orden**,
  no solo de la línea de esa oferta.
- Se activa, desactiva y ve desde `/admin/ofertas`.

## Goals

- Campo `usd_only` en `offers`, editable desde el diálogo de crear/editar de
  `/admin/ofertas` y visible en su tabla.
- Precio de la oferta marcada en USD en portada y listado, sin importar la
  moneda elegida globalmente.
- Checkout sin opciones de pago en CUP cuando el carrito tiene una oferta
  marcada, con la preselección movida a una opción USD.
- Rechazo en servidor de cualquier pedido con una oferta marcada pagada en CUP,
  aunque el cliente manipule la petición.
- Ofertas sin marcar: comportamiento actual intacto.

## Non-goals / out of scope

- Colecciones o monedas nuevas; ni cambiar tasas o redondeo de efectivo.
- Cambiar la semántica de `currency_code`: sigue siendo la moneda en que se
  guardó el precio de la oferta, no la moneda de cobro.
- Reescribir precios existentes ni convertir ofertas a USD en la base de datos.
- Dividir la orden mixta en dos pedidos ni prohibir productos normales.
- Vincular ofertas a proveedores concretos ni traer su moneda automáticamente.
- Cambiar el panel de métodos de pago ni la página de confirmación.

## Anti-goals

- Que el admin crea que apagó el flag y el checkout sigue sin CUP.
- Que el cliente vea USD pero el pedido se guarde en CUP, o al revés.
- Que una oferta anterior a la migración quede sin marcar y siga aceptando CUP.

## Behaviour

### Datos y admin

- `usd_only` es un campo booleano opcional en `offers`. Ausente equivale a
  `true` (ofertas anteriores al campo); `false` explícito equivale a oferta
  normal. La migración escribe `true` en las existentes para que el valor se
  vea también en el admin.
- `OfferInput.usdOnly?: boolean`, `AdminOffer.usdOnly: boolean` y
  `PublicOffer.usdOnly: boolean`, a través de `toAdminOffer` / `toPublicOffer`.
- `addOfferAction` default `true` cuando no llega el campo;
  `editOfferAction` lo escribe solo cuando llega explícito. La importación
  Excel hereda el default del servidor.
- Formulario de `/admin/ofertas`: casilla «Solo USD» marcada por defecto al
  crear y precargada al editar; la tabla muestra una insignia discreta cuando
  está activa. El toggle no toca `currency_code` ni el precio.
- Script idempotente `scripts/ensure-offer-usd-only-field.mjs`, con el mismo
  patrón que `ensure-offer-currency-field.mjs`: añade el campo y marca las
  ofertas existentes en `true`. Si el campo ya existe, respeta los valores que
  el admin haya cambiado después.

### Portada y listado

- `OfferCard` (compartido por `/` y `/ofertas`) usa USD como moneda de
  destino cuando `offer.usdOnly` es `true`, en lugar de la moneda global.
- Se reutiliza `convertOfferPrice` con la tasa USD activa. Si USD no está entre
  las monedas activas, se mantiene el comportamiento actual de visualización;
  no se inventa una tasa. El checkout seguirá bloqueando CUP igualmente.
- El carrito guarda `usdOnly` en el snapshot `CartOffer` para que el checkout
  pueda decidir sin esperar una petición. El snapshot es solo pista de UI: el
  servidor no confía en él.

### Checkout

- `buildPaymentOptions` acepta una lista opcional de monedas permitidas. Con
  una oferta marcada en el carrito, la lista es `["USD"]`: no aparecen tiles
  de CUP (efectivo ni transferencias).
- La preselección actual prefiere efectivo de la moneda global (CUP); con
  oferta marcada debe elegir el primer tile USD disponible. Si no hay ningún
  método USD activo, se mantiene el mensaje existente de «No hay un método de
  pago disponible».
- Los carritos guardados antes de la migración pueden traer líneas de oferta
  sin `usdOnly` en el snapshot. Esas líneas se tratan como solo USD: se oculta
  CUP y el servidor lo rechaza igual. Una oferta creada con el flag apagado
  envía `false` explícito, así que no se ve afectada.
- «Ver en USD» y «Precio en otras monedas» quedan limitados por la misma lista,
  sin controles nuevos.

### Servidor

- `createOrderAction` revalida cada `offerId` con datos frescos, como hoy. Si
  alguna oferta tiene `usd_only = true` y `orderData.currencyCode !== "USD"`,
  devuelve un error claro y no crea el pedido ni descuenta stock.
- La comprobación se hace con el registro leído de PocketBase, nunca con el
  `usdOnly` que venga del carrito del cliente.
- La comparación de moneda se hace en mayúsculas (`String(...).toUpperCase()`),
  para no depender de cómo el cliente escriba el código.
- La validación existente de método de pago y moneda sigue vigente: ambas
  restricciones se aplican a la misma orden.

## Constraints

- El campo de PocketBase debe añadirse sin romper los formularios actuales:
  PB descarta campos inexistentes sin avisar.
- Las ofertas ya creadas tienen que quedar marcadas en la migración; contar
  con que el admin las marque una por una deja pedidos en CUP colados.
- Cualquier cambio en el snapshot del carrito debe seguir siendo compatible
  con las líneas guardadas en localStorage que no traigan el campo nuevo.
- Sin librerías nuevas: se reutilizan `lib/offer-currency.ts`,
  `lib/payment-options.ts` y los patrones de scripts existentes.

## Verification

- Pruebas unitarias: normalización del flag en `lib/offers.ts`, default en
  acciones de admin, filtro de monedas en `buildPaymentOptions` y rechazo en
  servidor con oferta marcada + CUP.
- `eslint`, `tsc --noEmit`, `vitest run` y `next build` en verde.
- Comprobación funcional en `/admin/ofertas`, `/`, `/ofertas` y checkout
  con carrito mixto; si el navegador no está disponible, queda registrado como
  pendiente en la ficha FTD.

## Left to the builder

- Nombre concreto del helper que deriva las monedas permitidas del carrito y
  el sitio exacto del guarda en `createOrderAction`.
- Estructura visual de la casilla y la insignia en la tabla del admin.
- Reparto de pruebas entre archivos de dominio y de acciones.
