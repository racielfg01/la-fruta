---
author: Raciel Ferrin
branch: main
status: done
---
# Card del historial de órdenes legible de un vistazo

## Intent

Quien abre `/perfil` reconozca el estado de cada pedido sin leer cada card.
El problema no era falta de datos, sino que el badge de estado compite con el
ID, la fecha, los productos y el total.

## Scope

**Dentro**
- Franja lateral de 4 px con el color del estado, reutilizando la paleta que ya
  usan los badges: verde entregado, violeta enviado, naranja preparando, azul
  confirmado, amarillo pendiente y rojo cancelado.
- El badge de estado pasa al inicio de la card, con punto más grande y fondo
  marcado; ID y fecha quedan como metadatos secundarios.
- El importe va en la línea de productos, a la izquierda, en negrita.
- A la derecha solo quedan las acciones explícitas: «Detalles» (botón con
  icono de ojo) y «Valorar» (estrella ámbar cuando ya hay valoración). En
  móvil ocupan el ancho completo; en escritorio se alinean a la derecha.
- La card ya no es un único botón: cada acción tiene su propio `aria-label`
  con número de orden y estado, para lectores de pantalla.

**Fuera**
- Agrupar o separar la lista por estado.
- Cambiar filtros, búsqueda, paginación ni el contenido de los diálogos.
- Cambiar la paleta de badges ni su uso en el panel del admin.

## Checklist

- [x] Extraer el mapa de color a `orderStatusAccentClass` en `lib/order-flow.ts`.
- [x] Probar que los seis estados tienen color distinto y que entregado es
  verde y cancelado rojo.
- [x] Añadir la franja y reordenar la jerarquía en `app/perfil/page.tsx`.
- [x] Permitir `dotClassName` en `OrderStatusBadge` sin cambiar a los demás
  callers.
- [x] Mover el importe junto a los productos y dejar solo «Detalles» y
  «Valorar» a la derecha.
- [x] Verificar lint, tipos, tests y build tras el cambio de acciones.
- [ ] Comprobar la card en navegador o móvil real.

## Evidencia

- `lib/order-flow.test.ts`: tres pruebas nuevas, 9 en el archivo. Escritas
  antes de la implementación: fallaron con `TypeError: orderStatusAccentClass
  is not a function` y pasaron al añadir la función.
- Suite completa: 451 pruebas en 62 archivos, 0 errores de lint y de tipos.
- `next build`: correcto, `/perfil` sigue prerenderizado.
- Detector de Impeccable sobre `app/perfil/page.tsx` (incluido el cambio de
  acciones) y `components/order-badges.tsx`: sin hallazgos.
- No hay captura: el navegador integrado no está disponible en esta sesión,
  así que la comprobación visual queda pendiente.

## Siguiente

1. Abrir `/perfil` en un móvil y en escritorio y revisar que la franja no se
   recorta con `overflow-hidden` y que el total no se desborda al cambiar de
   moneda.
2. Si el estado sigue necesitando más peso, valorar un fondo teñido por estado en toda la
   card, sin añadir otra franja.
3. Cerrar esta ficha cuando exista la comprobación visual.
