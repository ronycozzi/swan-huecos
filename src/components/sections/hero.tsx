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
import { formatDuration } from '@/lib/format';
import { requestServiceSelection } from '@/lib/select-service-event';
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
  // La escala se ordena por duración: la portada se lee de menos a más rato.
  // El tope se redondea al hito de 30′ siguiente para que la regla termine en
  // un número legible y no en el largo del tratamiento más extenso.
  const escala = [...services]
    .filter((service) => service.durationMinutes > 0)
    .sort((a, b) => a.durationMinutes - b.durationMinutes)
    .slice(0, 6);
  const duracionMayor = escala.reduce(
    (mayor, service) => Math.max(mayor, service.durationMinutes),
    0,
  );
  const tope = Math.max(60, Math.ceil(duracionMayor / 30) * 30);
  const hitos = Array.from({ length: tope / 30 }, (_, i) => (i + 1) * 30);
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

      {/* `z-10`: la costura de Servicios (AnimatedLine) sangra hacia arriba
          hasta 340 px dentro de esta portada, y `#servicios` es `z-0` — o sea
          un contexto de apilado que se pinta DESPUÉS de todo `#top`. Sin este
          z-10 el degradado de la costura se componía encima del contenido del
          hero: el CTA `bg-champagne-dark` se pintaba #9b9489 en vez de
          #5c5145 (55 % de --bg-secondary encima), y su rótulo caía de 6.2:1
          a 2.1:1 de contraste; el CTA fantasma de al lado, de 10.8:1 a
          2.7:1. Con z-10 el contenido queda por
          encima de la costura sin taparla: este contenedor es transparente,
          así que el degradado se sigue viendo alrededor del texto. Va acá y no
          en `<section id="top">` a propósito: subir la sección entera taparía
          la costura completa, que es lo que ya le pasa a la de Nosotros. */}
      <motion.div
        style={prefersReducedMotion ? undefined : { y: contentY }}
        className="relative z-10 w-full"
      >
        <Container>
          {/*
            La portada mostraba un enunciado grande y, debajo, tres fotos de
            tratamientos. Antes ese mismo material estaba a izquierda y
            derecha. Cambió de lugar dos veces y siguió siendo lo mismo:
            enunciado que domina, imágenes que acompañan, una acción genérica.

            Lo que decide una reserva acá no es la foto ni la frase: es el
            tiempo. La portada pasa a ser una REGLA DE TIEMPO. Cada tratamiento
            es una barra cuyo largo es su duración real, todas apoyadas sobre
            la misma escala, y elegir una abre el turnero con ese servicio ya
            seleccionado. Se elige por el rato que una tiene libre, que es como
            se decide de verdad.
          */}
          <div className="flex flex-col gap-[clamp(1.75rem,4vw,2.75rem)]">
            <div
              style={{ '--enter-y': '14px', '--enter-delay': '200ms' } as CSSProperties}
              className="hero-reduced-safe swan-enter flex flex-wrap items-baseline gap-x-6 gap-y-2"
            >
              <p className="flex items-center gap-3 font-mono text-[0.6875rem] font-medium uppercase tracking-[0.32em] text-champagne-dark">
                <span aria-hidden className="h-px w-10 bg-champagne-dark/60" />
                {siteContent.brand.name}
              </p>
              <p className="text-sm text-text-secondary">{content.subtitle}</p>
            </div>

            {/* El enunciado sigue entrando palabra por palabra y por CSS, no por
                Motion: sin eso saldría del servidor invisible y aparecería recién
                al hidratar. Lo que cambió es la escala —ya no es el monumento de
                la portada, es la línea que acompaña a la regla. */}
            <h1 className="max-w-[22ch] overflow-hidden text-balance font-display text-[clamp(1.75rem,3vw,2.75rem)] leading-[1.06] tracking-[-0.02em]">
              {titleWords.map((word, i) => (
                <Fragment key={word + i}>
                  <span className="inline-block overflow-hidden pb-1 align-top">
                    <span
                      style={
                        {
                          '--enter-y': '110%',
                          '--enter-duration': '820ms',
                          '--enter-delay': `${260 + i * 45}ms`,
                        } as CSSProperties
                      }
                      className="hero-reduced-safe swan-enter inline-block font-display text-[clamp(1.75rem,3vw,2.75rem)] font-medium leading-[1.06] tracking-[-0.02em] text-text-primary"
                    >
                      {word}
                    </span>
                  </span>
                  {/* El separador va como texto suelto del h1, no dentro de un
                      `inline-block`: un inline-block cuyo único contenido es un
                      espacio lo colapsa a cero y el título sale "Unespacio.
                      Muchasformas". El h1 ya lleva la escala del display, así
                      que el espacio mide lo que tiene que medir y además sigue
                      siendo un punto válido de corte de línea. */}
                  {i < titleWords.length - 1 ? ' ' : null}
                </Fragment>
              ))}
            </h1>

            {escala.length > 0 ? (
              <div
                style={{ '--enter-y': '18px', '--enter-delay': '420ms' } as CSSProperties}
                className="hero-reduced-safe swan-enter swan-regla"
              >
                <div className="swan-regla__cabecera">
                  <p className="swan-regla__pregunta">
                    {publicText(locale, '¿Cuánto tiempo tenés?', 'How much time do you have?')}
                  </p>
                  <ol aria-hidden className="swan-regla__escala">
                    {hitos.map((minutos) => (
                      <li
                        key={minutos}
                        className="swan-regla__hito"
                        style={{ '--posicion': minutos / tope } as CSSProperties}
                      >
                        <span className="swan-regla__hito-marca" />
                        <span className="swan-regla__hito-texto">{minutos}′</span>
                      </li>
                    ))}
                  </ol>
                </div>

                <ul className="swan-regla__lista">
                  {escala.map((service, index) => (
                    <li key={service.id} className="swan-regla__fila">
                      <a
                        href="#reservas"
                        onClick={() => requestServiceSelection(service.id)}
                        className="swan-regla__enlace"
                        style={{ '--duracion': service.durationMinutes / tope } as CSSProperties}
                      >
                        <span className="swan-regla__ficha">
                          <span className="swan-regla__categoria">{service.category}</span>
                          <span className="swan-regla__nombre">{service.name}</span>
                        </span>

                        {/* La barra mide lo que dura el tratamiento, así que la imagen
                            también: `sizes` se calcula por barra y el navegador deja de
                            bajar 750 px para mostrar 300. */}
                        <span aria-hidden className="swan-regla__barra">
                          {service.image ? (
                            <Image
                              src={service.image}
                              alt=""
                              fill
                              priority={index === 0}
                              sizes={`(min-width: 1024px) ${Math.max(8, Math.round((service.durationMinutes / tope) * 46))}vw, ${Math.max(16, Math.round((service.durationMinutes / tope) * 92))}vw`}
                              className="swan-regla__foto"
                            />
                          ) : null}
                        </span>

                        <span className="swan-regla__tiempo">
                          {formatDuration(service.durationMinutes, locale)}
                        </span>
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            <div
              style={{ '--enter-y': '12px', '--enter-delay': '620ms' } as CSSProperties}
              data-hero="actions"
              className="hero-reduced-safe swan-enter flex flex-wrap items-center gap-x-8 gap-y-4 border-t border-border pt-6"
            >
              <MagneticButton>
                <Button href="#reservas" variant="primary">
                  {content.ctaPrimary}
                </Button>
              </MagneticButton>
              <Button href="#servicios" variant="ghost">
                {content.ctaSecondary}
              </Button>
              <span className="text-sm text-text-secondary">
                {publicText(
                  locale,
                  'Servicio, profesional y horario a tu elección',
                  'Your choice of service, professional and time',
                )}
              </span>
            </div>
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
