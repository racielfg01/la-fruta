import { ImageResponse } from 'next/og'
import { getPublicSettings } from '@/app/actions/public'
import { HOME_TITLE, SITE_NAME } from '@/lib/seo'

/**
 * Imagen de reserva al compartir la tienda. Salvo que el admin haya subido una
 * en Configuración general, es la que ven WhatsApp, Facebook y X.
 *
 * Se genera por petición para que el nombre de la tienda y el color salgan de
 * la configuración: si se prerenderizara, un cambio en el admin no se vería
 * hasta el siguiente despliegue.
 */
export const dynamic = 'force-dynamic'

export const alt = `${SITE_NAME} — ${HOME_TITLE}`
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

export default async function OpengraphImage() {
  const settings = await getPublicSettings()

  const storeName = settings.storeName || SITE_NAME
  const description = settings.storeDescription || 'Del campo a tu mesa'
  const accent = settings.accent_color || '#0ea5a5'
  const primary = settings.primary_color || '#0f2a52'
  const initial = storeName.trim().charAt(0).toUpperCase() || 'M'

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '64px 72px',
          background: `linear-gradient(135deg, ${primary} 0%, ${accent} 100%)`,
          color: '#ffffff',
          fontFamily: 'sans-serif',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
          <div
            style={{
              width: 64,
              height: 64,
              borderRadius: 18,
              background: accent,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: 38,
              fontWeight: 800,
            }}
          >
            {initial}
          </div>
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <div style={{ fontSize: 34, fontWeight: 700 }}>{storeName}</div>
            <div style={{ fontSize: 22, color: '#d7f3ee' }}>{description}</div>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
          <div
            style={{
              fontSize: 62,
              fontWeight: 800,
              lineHeight: 1.08,
              letterSpacing: -1,
              maxWidth: 980,
            }}
          >
            {HOME_TITLE}
          </div>
          <div style={{ fontSize: 28, color: '#d7f3ee' }}>
            Frutas, viandas y verduras frescas · Entrega por zona · Pago en efectivo
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 22 }}>
          <span style={{ color: '#d7f3ee' }}>mercatoma.vercel.app</span>
          <span style={{ color: '#d7f3ee' }}>Santiago de Cuba</span>
        </div>
      </div>
    ),
    size
  )
}
