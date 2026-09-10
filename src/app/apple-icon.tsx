import { ImageResponse } from 'next/og';

/**
 * Ícono para "Agregar a pantalla de inicio" en iOS.
 *
 * `icon.svg` cubre la pestaña del navegador, pero Safari no acepta SVG como
 * apple-touch-icon: sin este archivo, una clienta que guarda la web en su
 * teléfono — que es exactamente lo que se busca cuando el link vive en la
 * bio de Instagram — se queda con una captura de pantalla borrosa como
 * ícono.
 *
 * Se genera con `next/og` en vez de commitear un PNG: el trazo es el mismo
 * que el de `icon.svg` y así no hay dos archivos que se puedan desincronizar
 * cuando cambie la marca. Next lo prerenderiza en el build.
 */
export const size = { width: 180, height: 180 };
export const contentType = 'image/png';

const GROUND = '#e8e7e3';
const CHAMPAGNE = '#a78e70';

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          // Fondo opaco a propósito: iOS compone el ícono sobre el fondo de
          // pantalla del usuario y le recorta las esquinas él mismo, así que
          // un PNG transparente sale como un trazo suelto sobre cualquier foto.
          backgroundColor: GROUND,
        }}
      >
        <svg width="180" height="180" viewBox="0 0 64 64">
          <path
            d="M8 40C16 34 20 46 30 40C40 34 42 22 54 24"
            fill="none"
            stroke={CHAMPAGNE}
            strokeWidth="3.6"
            strokeLinecap="round"
          />
        </svg>
      </div>
    ),
    size,
  );
}
