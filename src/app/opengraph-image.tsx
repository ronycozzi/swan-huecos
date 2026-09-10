import { ImageResponse } from 'next/og';

import { siteContent } from '@/lib/data/site-content';

/**
 * Share preview for WhatsApp, Instagram's link sticker, Facebook and X.
 * There was none: `layout.tsx` declared `openGraph` without `images` and
 * `twitter.card: 'summary'`, so the link this business actually distributes
 * — the Instagram bio link, and clients forwarding the site to friends —
 * rendered as a bare grey text row. Next picks this file up automatically
 * and emits both `og:image` and `twitter:image`.
 *
 * Deliberately STATIC: no DB read, no request-time API, so Next prerenders
 * it once at build. Reading SiteContent here would make it dynamic AND
 * would need a reachable database during `next build`, which the Docker
 * image build does not have.
 *
 * Only the wordmark and a fact that can't go stale ("Reservá tu turno
 * online") — no address, no hours, no service list. Anything the salon
 * edits later would silently rot inside a cached PNG, and unlike page copy
 * nobody would ever notice.
 *
 * Typeface is the Geist regular that `next/og` bundles. The brand serif
 * (Cormorant, via next/font) is downloaded into .next at build and its
 * bytes aren't reachable from here, and fetching a font at build time would
 * put a network dependency in the Docker build. Hierarchy therefore comes
 * from scale, letter-spacing and colour rather than from weight or family.
 */
export const alt = `${siteContent.brand.name} — Reservá tu turno online`;
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

const INK = '#252523';
const GROUND = '#e8e7e3';
const CHAMPAGNE = '#a78e70';
const CHAMPAGNE_DARK = '#5c5145';
const WINE = '#6d3346';

export default async function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          position: 'relative',
          backgroundColor: GROUND,
        }}
      >
        {/* Same wine ambience the Hero and Footer carry, so the preview
            reads as the same surface the link actually opens onto. Pitched
            well above the site's own opacities on purpose: a share card is
            seen at thumbnail size in a chat list, where the subtlety that
            works on a full page just flattens into grey. */}
        {/* Explicit box + pixel radii, not `inset: 0` and percentage radii:
            satori sizes through yoga, which does not resolve `inset`
            shorthand, so the first version of these two layers rendered
            nothing at all and the card came out flat grey. */}
        <div
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            width: 1200,
            height: 630,
            backgroundImage:
              'radial-gradient(760px 560px at 1080px 0px, rgba(109,51,70,0.30), rgba(109,51,70,0) 70%)',
          }}
        />
        <div
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            width: 1200,
            height: 630,
            backgroundImage:
              'radial-gradient(640px 460px at 0px 630px, rgba(167,142,112,0.42), rgba(167,142,112,0) 70%)',
          }}
        />

        {/* Wine field anchoring the right third — the asymmetric weight that
            keeps this from reading as a centred default card. */}
        <div
          style={{
            position: 'absolute',
            top: 0,
            right: 0,
            bottom: 0,
            width: 150,
            display: 'flex',
            backgroundColor: WINE,
          }}
        />

        {/* Inset hairline frame — the site's own border-hairline language. */}
        <div
          style={{
            position: 'absolute',
            top: 44,
            right: 194,
            bottom: 44,
            left: 44,
            border: `1px solid ${CHAMPAGNE}66`,
          }}
        />

        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            width: '100%',
            padding: '104px 240px 104px 96px',
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <div
              style={{
                fontSize: 22,
                letterSpacing: 8,
                textTransform: 'uppercase',
                color: CHAMPAGNE_DARK,
              }}
            >
              Estética · Bienestar
            </div>
            <div
              style={{
                marginTop: 26,
                fontSize: 104,
                lineHeight: 1,
                letterSpacing: -4,
                color: INK,
              }}
            >
              {siteContent.brand.name}
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <div style={{ display: 'flex', width: 168, height: 2, backgroundColor: CHAMPAGNE }} />
            <div style={{ marginTop: 28, fontSize: 34, letterSpacing: -0.4, color: INK }}>
              Reservá tu turno online
            </div>
          </div>
        </div>
      </div>
    ),
    size,
  );
}
