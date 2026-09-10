'use client';

import { Fragment, useRef, type CSSProperties } from 'react';
import Image from 'next/image';
import {
  motion,
  useScroll,
  useTransform,
  useMotionValue,
  useSpring,
  useInView,
} from 'motion/react';

import { Button } from '@/components/ui/button';
import { Container } from '@/components/ui/container';
import { MagneticButton } from '@/components/motion/magnetic-button';
import { usePrefersReducedMotion } from '@/lib/hooks/use-prefers-reduced-motion';
import type { Service } from '@/lib/data/types';
// DURATION ya no se importa: la duración del campo ambiental vive ahora en el
// CSS de .swan-enter, con el mismo valor (DURATION.editorial = 0.9s).
import { SCALE, SPRING } from '@/lib/motion/tokens';
import { siteContent } from '@/lib/data/site-content';
import { publicText, type PublicLocale } from '@/lib/public-i18n';

/** Shared by OrganicField's drift and the light-shift layer's opacity pulse
 * — one duration, so the Hero's two ambient loops move together. */
const ORGANIC_FIELD_DURATION = 13;

export function Hero({
  content,
  services = [],
  locale,
}: {
  content: (typeof siteContent)['hero'];
  services?: Service[];
  locale: PublicLocale;
}) {
  const titleWords = content.title.split(' ');
  const visualServices = services.filter((service) => service.image).slice(0, 3);
  const sectionRef = useRef<HTMLElement>(null);
  const prefersReducedMotion = usePrefersReducedMotion();
  // The ambient loops below run on `repeat: Infinity` — without this they'd
  // keep animating (and costing main-thread/compositor cycles) for the rest
  // of the session even once the user has scrolled several screens past the
  // Hero. Flagged in the Phase 2 perf audit.
  const isInView = useInView(sectionRef);
  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start start', 'end start'],
  });

  const fieldY = useTransform(scrollYProgress, [0, 1], ['0%', '16%']);
  const fieldOpacity = useTransform(scrollYProgress, [0, 1], [1, 0]);
  const contentY = useTransform(scrollYProgress, [0, 1], ['0%', '8%']);

  // Pointer-reactive depth — the field drifts toward the cursor, springed for
  // a fluid follow instead of 1:1 tracking. A second, independent motion
  // layer from the scroll-linked one above, so the two never fight over the
  // same transform.
  const pointerX = useMotionValue(0);
  const pointerY = useMotionValue(0);
  const springX = useSpring(pointerX, SPRING.smooth);
  const springY = useSpring(pointerY, SPRING.smooth);
  const pointerFieldX = useTransform(springX, [-1, 1], [-28, 28]);
  const pointerFieldY = useTransform(springY, [-1, 1], [-22, 22]);

  function handlePointerMove(event: React.PointerEvent<HTMLElement>) {
    if (prefersReducedMotion || event.pointerType !== 'mouse') return;
    const rect = event.currentTarget.getBoundingClientRect();
    pointerX.set(((event.clientX - rect.left) / rect.width - 0.5) * 2);
    pointerY.set(((event.clientY - rect.top) / rect.height - 0.5) * 2);
  }

  function handlePointerLeave() {
    pointerX.set(0);
    pointerY.set(0);
  }

  // En pantallas grandes el margen superior era pt-20 —80 px— y la cabecera
  // mide 81: el primer renglón del hero arrancaba un píxel por debajo de ella.
  // No se veía, porque la caja de línea incluye el interlineado y las letras
  // quedaban holgadas, pero la superposición era real. pt-24 lo despeja sin
  // tocar el ritmo vertical.
  return (
    <section
      id="top"
      ref={sectionRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className="relative flex min-h-[72svh] items-start overflow-hidden pt-28 sm:min-h-[76svh] lg:items-center lg:pt-24"
    >
      {/* Ver la nota de .swan-enter más abajo: si el campo siguiera entrando
          por JS, el fondo aparecería recién al hidratar y el hero se vería
          plano en el primer paint y después "se encendería". */}
      <div
        aria-hidden
        className="swan-enter pointer-events-none absolute inset-0"
        style={{ '--enter-duration': '900ms', '--enter-ease': 'var(--ease-soft)' } as CSSProperties}
      >
        <motion.div
          className="absolute inset-0"
          style={prefersReducedMotion ? undefined : { y: fieldY, opacity: fieldOpacity }}
        >
          {/* Pointer-reactive layer — independent from the scroll-linked
              transform above, so the field drifts toward the cursor on top
              of (not instead of) the scroll parallax. */}
          <motion.div
            className="absolute inset-0"
            style={prefersReducedMotion ? undefined : { x: pointerFieldX, y: pointerFieldY }}
          >
            <OrganicField idle={!prefersReducedMotion && isInView} />
          </motion.div>
          <div
            aria-hidden
            className="absolute inset-0"
            style={{
              background:
                'radial-gradient(58% 52% at 20% 40%, rgba(232,231,227,0.65) 0%, rgba(232,231,227,0) 70%)',
            }}
          />
          {/* Second, independent light-shift layer — hidden on mobile so
              small screens carry one fewer animated layer. Shares
              OrganicField's exact 13s duration (not a separate ambient
              constant) so the two loops breathe in phase instead of
              drifting against each other over time — two unsynchronized
              infinite loops in the same viewport reads as busy, not quiet. */}
          <motion.div
            aria-hidden
            className="absolute inset-0 hidden sm:block"
            style={{
              background:
                'radial-gradient(50% 44% at 76% 26%, rgba(109,51,70,0.22) 0%, rgba(109,51,70,0) 72%)',
            }}
            animate={prefersReducedMotion || !isInView ? undefined : { opacity: [0.25, 1, 0.25] }}
            transition={
              prefersReducedMotion || !isInView
                ? undefined
                : { duration: ORGANIC_FIELD_DURATION, repeat: Infinity, ease: 'easeInOut' }
            }
          />
        </motion.div>
      </div>

      <motion.div
        style={prefersReducedMotion ? undefined : { y: contentY }}
        className="relative w-full"
      >
        <Container>
          {/*
            La portada abría como las otras demos del estudio: el enunciado a
            la izquierda y un visual enfrentado a la derecha. En un centro de
            estética eso desaprovecha lo único que decide: ver el tratamiento.

            El texto pasa a una franja contenida arriba y los tratamientos
            bajan a una fila de piezas altas, a la misma altura, como una
            galería. Se elige mirando, no leyendo.
          */}
          <div className="flex flex-col gap-12 lg:gap-14">
            <div className="max-w-3xl">
              <p className="flex items-center gap-3 font-mono text-[0.6875rem] font-medium uppercase tracking-[0.32em] text-champagne-dark">
                <span aria-hidden className="h-px w-10 bg-champagne-dark/60" />
                {siteContent.brand.name}
              </p>

              <h1 className="mt-7 overflow-hidden text-balance">
                {titleWords.map((word, i) => (
                  <Fragment key={word + i}>
                    <span className="inline-block overflow-hidden pb-2 align-top">
                      <span
                        style={
                          {
                            '--enter-y': '110%',
                            '--enter-duration': '1000ms',
                            '--enter-delay': `${200 + i * 55}ms`,
                          } as CSSProperties
                        }
                        className="hero-reduced-safe swan-enter inline-block font-display text-[clamp(3rem,5.5vw,5.75rem)] font-medium leading-[0.96] tracking-[-0.025em] text-text-primary"
                      >
                        {word}
                      </span>
                    </span>
                    {/* Real space as a sibling, outside the clipped box — keeps
                        the accessible text "word word" instead of "wordword".
                        Sized to match the word glyphs so the gap reads correctly
                        at this display scale instead of the inherited body size. */}
                    {i < titleWords.length - 1 ? (
                      <span className="inline-block font-display text-[clamp(3rem,5.5vw,5.75rem)]">
                        {' '}
                      </span>
                    ) : null}
                  </Fragment>
                ))}
              </h1>

              <div className="mt-9 max-w-2xl">
                <p
                  style={
                    { '--enter-y': '16px', '--enter-delay': '700ms' } as CSSProperties
                  }
                  className="hero-reduced-safe swan-enter max-w-[54ch] text-balance text-base leading-relaxed text-text-secondary sm:text-lg"
                >
                  {content.subtitle}
                </p>

                <div
                  style={
                    { '--enter-y': '16px', '--enter-delay': '820ms' } as CSSProperties
                  }
                  className="hero-reduced-safe swan-enter mt-7 flex flex-wrap items-center gap-x-8 gap-y-4"
                >
                  <MagneticButton>
                    <Button href="#reservas" variant="primary">
                      {content.ctaPrimary}
                    </Button>
                  </MagneticButton>
                  <Button href="#servicios" variant="ghost">
                    {content.ctaSecondary}
                  </Button>
                </div>
              </div>

{/* Entrada por CSS (.swan-enter en globals.css), no por Motion: Motion
              resuelve `initial` en el primer render y lo escribe como style
              inline, así que esto salía del servidor invisible y no se veía
              hasta que hidrataba el bundle. Los números son los mismos que
              tenía la animación de JS. */}
              <div
                style={
                  { '--enter-y': '12px', '--enter-delay': '940ms' } as CSSProperties
                }
                className="hero-reduced-safe swan-enter mt-9 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-border pt-5"
              >
                <span className="font-mono text-[0.625rem] font-semibold uppercase tracking-[0.2em] text-wine">
                  {publicText(locale, 'En un mismo lugar', 'All in one place')}
                </span>
                <span
                  aria-hidden
                  className="hidden h-1 w-1 rounded-full bg-champagne-dark sm:block"
                />
                <span className="text-sm text-text-secondary">
                  {publicText(
                    locale,
                    'Servicio, profesional y horario a tu elección',
                    'Your choice of service, professional and time',
                  )}
                </span>
              </div>
            </div>

            {visualServices.length > 0 ? (
              <div
                style={
                  {
                    '--enter-x': '28px',
                    '--enter-duration': '1100ms',
                    '--enter-delay': '450ms',
                  } as CSSProperties
                }
                className="hero-reduced-safe swan-enter relative"
              >
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 sm:gap-5">
                  {visualServices.map((service, index) => (
                    <figure
                      key={service.id}
                      className="relative h-[15rem] overflow-hidden border border-white/30 shadow-[var(--shadow-elevated)] sm:h-[19rem] lg:h-[23rem]"
                    >
                      <Image
                        src={service.image!}
                        alt=""
                        fill
                        priority={index === 0}
                        sizes="(min-width: 640px) 31vw, 92vw"
                        className="object-cover transition-transform duration-700 ease-[var(--ease-fluid)] hover:scale-[1.025]"
                      />
                      <div
                        aria-hidden
                        className="absolute inset-0 bg-gradient-to-t from-[rgba(37,37,35,0.72)] via-transparent to-transparent"
                      />
                      <figcaption
                        className="absolute inset-x-4 bottom-4 text-white"
                      >
                        <span className="font-mono text-[0.625rem] uppercase tracking-[0.18em] text-white/75">
                          {service.category}
                        </span>
                        <span className="mt-1 block font-display text-lg leading-tight sm:text-xl">
                          {service.name}
                        </span>
                      </figcaption>
                    </figure>
                  ))}

                </div>

                <div className="mt-5 inline-flex flex-wrap items-baseline gap-x-3 gap-y-1 border border-border bg-surface-solid/95 px-4 py-3 shadow-[var(--shadow-elevated)] backdrop-blur-sm">
                  <p className="font-mono text-[0.625rem] uppercase tracking-[0.18em] text-champagne-dark">
                    {publicText(locale, 'Reserva online', 'Online booking')}
                  </p>
                  <p className="text-sm text-text-primary">
                    {publicText(locale, 'Simple, clara y a tu ritmo.', 'Simple, clear and at your pace.')}
                  </p>
                </div>
              </div>
            ) : null}
          </div>
        </Container>
      </motion.div>
    </section>
  );
}

/** Layered flowing-line field — the abstract, non-literal "swan on water" motif. */
function OrganicField({ idle }: { idle: boolean }) {
  return (
    <motion.svg
      viewBox="0 0 1600 1000"
      preserveAspectRatio="xMidYMid slice"
      className="h-full w-full"
      aria-hidden="true"
      animate={
        idle
          ? {
              x: [0, 34, 0, -34, 0],
              y: [0, -24, 0, 24, 0],
              rotate: [0, 1.5, 0, -1.5, 0],
              scale: [SCALE.breatheMin, SCALE.breatheMax, SCALE.breatheMin],
            }
          : undefined
      }
      transition={
        idle ? { duration: ORGANIC_FIELD_DURATION, repeat: Infinity, ease: 'easeInOut' } : undefined
      }
    >
      <path
        d="M-100 620C160 560 260 760 560 700C860 640 940 420 1240 460C1460 490 1560 380 1720 340"
        stroke="var(--accent-champagne)"
        strokeOpacity={0.4}
        strokeWidth={1.5}
        fill="none"
      />
      <path
        d="M-100 780C220 860 340 660 660 700C980 740 1040 900 1360 840C1500 815 1600 860 1740 900"
        stroke="var(--accent-champagne)"
        strokeOpacity={0.24}
        strokeWidth={1.5}
        fill="none"
      />
      <path
        d="M-100 400C260 320 420 480 740 400C1060 320 1160 200 1460 260C1580 285 1680 240 1780 200"
        stroke="var(--border-strong)"
        strokeOpacity={0.55}
        strokeWidth={1}
        fill="none"
      />
      <path
        d="M700 -50C820 220 640 380 780 620C900 820 760 940 820 1080"
        stroke="var(--accent-champagne)"
        strokeOpacity={0.2}
        strokeWidth={1.5}
        fill="none"
      />
      <path
        d="M1180 -60C1260 140 1120 260 1220 460C1310 640 1500 660 1560 840"
        stroke="var(--accent-dark)"
        strokeOpacity={0.14}
        strokeWidth={1}
        fill="none"
      />
    </motion.svg>
  );
}
