export function flyToCart(source: HTMLElement | null, imageUrl?: string) {
  if (typeof window === "undefined" || !source) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const mobileTarget = document.querySelector<HTMLElement>('[data-cart-target="mobile"]');
  const desktopTarget = document.querySelector<HTMLElement>('[data-cart-target="desktop"]');

  const isVisible = (el: HTMLElement | null) => {
    if (!el) return false;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return false;
    const style = getComputedStyle(el);
    return style.visibility !== "hidden" && style.display !== "none";
  };

  // Prioridad móvil: en pantallas pequeñas el destino es siempre el carrito de abajo.
  const mobileVisible = isVisible(mobileTarget);
  const desktopVisible = isVisible(desktopTarget);
  const preferMobile = window.innerWidth < 768;
  const target = preferMobile
    ? (mobileVisible ? mobileTarget : desktopVisible ? desktopTarget : null)
    : (desktopVisible ? desktopTarget : mobileVisible ? mobileTarget : null);
  if (!target) return;

  const card = source.closest?.("[data-product-card]") as HTMLElement | null;
  const cardImg = card?.querySelector("img") as HTMLImageElement | null;
  const visualSource =
    source instanceof HTMLImageElement
      ? source
      : cardImg ?? card ?? source;
  const from = visualSource.getBoundingClientRect();
  const to = target.getBoundingClientRect();
  if (to.width <= 0 || to.height <= 0) return;

  // Si el origen no tiene tamaño medible, salimos desde cerca del centro de la tarjeta/botón.
  const originRect = from.width > 0 && from.height > 0 ? from : source.getBoundingClientRect();
  const finalFrom = originRect.width > 0 && originRect.height > 0
    ? originRect
    : ({ left: window.innerWidth / 2 - 40, top: window.innerHeight / 2 - 40, width: 80, height: 80 } as DOMRect);

  const isMobile = window.innerWidth < 768;
  const size = Math.round(Math.max(72, Math.min(Math.max(finalFrom.width, finalFrom.height) || 88, isMobile ? 92 : 112)));
  const startX = Math.min(Math.max(8, finalFrom.left + finalFrom.width / 2 - size / 2), window.innerWidth - size - 8);
  const startY = Math.min(Math.max(8, finalFrom.top + finalFrom.height / 2 - size / 2), window.innerHeight - size - 8);
  const endX = Math.min(Math.max(8, to.left + to.width / 2 - size / 2), window.innerWidth - size - 8);
  const endY = Math.min(Math.max(8, to.top + to.height / 2 - size / 2), window.innerHeight - size - 8);

  const clone = document.createElement("div");
  clone.setAttribute("aria-hidden", "true");
  clone.style.position = "fixed";
  clone.style.left = "0";
  clone.style.top = "0";
  clone.style.width = `${size}px`;
  clone.style.height = `${size}px`;
  clone.style.borderRadius = "16px";
  clone.style.overflow = "hidden";
  clone.style.zIndex = "2147483647";
  clone.style.pointerEvents = "none";
  clone.style.boxShadow = "0 16px 40px rgba(0,0,0,0.35)";
  clone.style.border = "2px solid rgba(255,255,255,0.95)";
  clone.style.background = "hsl(var(--primary, 142 71% 45%))";
  clone.style.willChange = "transform, opacity";
  clone.style.opacity = "1";

  // Usar la imagen ya cargada en pantalla (evita clones en blanco por carga pendiente).
  const sourceImg =
    visualSource instanceof HTMLImageElement
      ? visualSource
      : (card?.querySelector("img") as HTMLImageElement | null);
  const resolvedImageUrl =
    (sourceImg instanceof HTMLImageElement && (sourceImg.currentSrc || sourceImg.src)) || imageUrl;

  if (resolvedImageUrl) {
    const img = document.createElement("img");
    img.alt = "";
    img.decoding = "sync";
    (img as any).loading = "eager";
    img.style.width = "100%";
    img.style.height = "100%";
    img.style.objectFit = "cover";
    img.style.display = "block";
    img.draggable = false;
    img.src = resolvedImageUrl;
    clone.appendChild(img);
  }

  // Marcador visible aunque la imagen tarde (evita "no se ve nada").
  const dot = document.createElement("div");
  dot.style.position = "absolute";
  dot.style.inset = "0";
  dot.style.background = "linear-gradient(135deg, rgba(34,197,94,0.25), rgba(255,255,255,0.0))";
  clone.appendChild(dot);

  document.body.appendChild(clone);

  const dx = endX - startX;
  const dy = endY - startY;
  const distance = Math.hypot(dx, dy);
  // Duración según distancia: más lenta para que el vuelo se aprecie bien.
  const duration = Math.round(Math.min(1800, Math.max(950, distance * 1.8)));
  // Arco suave hacia arriba; se limita para que no se vea raro en distancias cortas.
  const lift = Math.min(150, Math.max(28, distance * 0.16));
  const midX = dx * 0.42;
  const midY = dy * 0.42 - lift;

  const startAnim = () => {
    if (!clone.isConnected) return;
    const anim = clone.animate(
      [
        { transform: `translate3d(${startX}px, ${startY}px, 0) scale(1)`, opacity: 1, borderRadius: "16px" },
        { transform: `translate3d(${startX + midX}px, ${startY + midY}px, 0) scale(0.56)`, opacity: 0.98, offset: 0.55, borderRadius: "18px" },
        { transform: `translate3d(${endX}px, ${endY}px, 0) scale(0.2)`, opacity: 0.45, borderRadius: "999px" },
      ],
      { duration, easing: "cubic-bezier(0.22, 0.8, 0.2, 1)", fill: "forwards" }
    );

    const bump = () => {
      target.animate(
        [
          { transform: "scale(1)" },
          { transform: "scale(1.28)" },
          { transform: "scale(0.96)" },
          { transform: "scale(1)" },
        ],
        { duration: 320, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" }
      );
    };

    anim.onfinish = () => {
      clone.remove();
      bump();
    };
    anim.oncancel = () => clone.remove();
  };

  const imgEl = clone.querySelector("img") as HTMLImageElement | null;
  if (imgEl && !imgEl.complete) {
    let done = false;
    const go = () => {
      if (done) return;
      done = true;
      startAnim();
    };
    imgEl.addEventListener("load", go, { once: true });
    imgEl.addEventListener("error", go, { once: true });
    // No bloquear: si la imagen tarda, igual mostramos el vuelo.
    setTimeout(go, 120);
  } else {
    startAnim();
  }
}
