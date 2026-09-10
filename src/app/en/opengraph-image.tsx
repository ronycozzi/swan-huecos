import { ImageResponse } from 'next/og';

import { siteContent } from '@/lib/data/site-content';

export const alt = `${siteContent.brand.name} — Book your appointment online`;
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

const INK = '#252523';
const GROUND = '#e8e7e3';
const CHAMPAGNE = '#a78e70';
const CHAMPAGNE_DARK = '#5c5145';
const WINE = '#6d3346';

/** English share card for the localized canonical route. */
export default function EnglishOpengraphImage() {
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
              Beauty · Wellbeing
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
              Book your appointment online
            </div>
          </div>
        </div>
      </div>
    ),
    size,
  );
}
