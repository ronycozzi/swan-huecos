# Auditoría de movimiento — Swan Estética

Estado real del código a 2026-08-06, antes de tocar nada. Objetivo: separar
"ya existe y sirve de base" de "es decorativo y no genera la sensación de
sistema vivo" — el diagnóstico del brief es correcto y se confirma acá con
evidencia de archivo/línea, no de memoria.

## Librerías instaladas

- `motion` (Framer Motion, paquete nuevo) `^13.0.0` — única librería de
  animación en el proyecto.
- No hay GSAP, AOS, Lenis, ni ninguna librería de partículas/smooth-scroll.
- No hay CSS Scroll-Driven Animations (`animation-timeline`, `view()`) en
  ningún lado — `globals.css` no las usa.
- No hay `IntersectionObserver` manual — todo el reveal-on-scroll pasa por
  `whileInView` de Motion (que internamente usa IO), vía el componente
  `Reveal`.

## Infraestructura de motion existente

| Pieza | Archivo | Qué hace | Reusable tal cual |
|---|---|---|---|
| Tokens de easing/duración | `src/app/globals.css:69-74` | `--ease-fluid`, `--ease-soft`, 4 duraciones (`fast/base/slow/slower`) | Sí, como base — falta escala completa (spring, stagger, distancias, scroll-ranges) |
| Variants compartidas | `src/lib/motion/variants.ts` | `fadeUp`, `fadeIn`, `staggerChildren()`, `drawLine`, `slideInRight/Left`, `scaleIn` | Sí — son el vocabulario de "reveal", no de "coreografía" |
| `usePrefersReducedMotion` | `src/lib/hooks/use-prefers-reduced-motion.ts` | Hook `useSyncExternalStore` sobre la media query | Sí, correcto y ya usado en todos lados |
| `<Reveal>` | `src/components/ui/reveal.tsx` | Wrapper `whileInView` + `viewport:{once:true}`, fallback estático en reduced motion | Sí, como primitiva de reveal-once — no sirve para scroll-linked |
| `<CurrentLine>` | `src/components/ui/current-line.tsx` | SVG con `drawLine` (stroke-draw) al entrar en viewport + sway idle infinito (`x/y` en loop) | Parcial — ver hallazgo #1 |
| `<SectionDivider>` | `src/components/ui/section-divider.tsx` | Envuelve `<CurrentLine>` entre secciones | No — cada instancia es independiente, ver hallazgo #1 |
| Scroll progress del header | `src/components/sections/header.tsx:22-23,34-38` | `useScroll()` + `useSpring()` → barra `scaleX` de 1px en el borde inferior del header | Sí, ya es scroll-linked de verdad (no whileInView) |
| Parallax del Hero | `src/components/sections/hero.tsx:27-34` | `useScroll({target: sectionRef})` + `useTransform` sobre `fieldY/fieldOpacity/contentY` | Sí, ya es scroll-linked — ver hallazgo #2 sobre alcance |
| `useAutoHeight` | `src/lib/hooks/use-auto-height.ts` | Mide altura real del contenido y anima `height` vía CSS transition manual (no Motion `layout`) | No — ver hallazgo #3 |
| `layoutId` compartido | `src/components/sections/reservas/calendar.tsx:110-115` | El día seleccionado del calendario usa `layoutId="calendar-selected-day"` para el fondo que se desliza entre celdas | Sí — es el único uso real de layout animations en todo el proyecto |

## Qué se mueve hoy, sección por sección

### Header
- Entrada: wordmark con fade+y al montar (una vez).
- Scroll: barra de progreso 1px real (spring sobre `scrollYProgress` de toda la página), fondo con blur al pasar 32px de scroll (`useScrolled`).
- **Evento:** carga + scroll continuo (para la barra). **Duración:** spring, sin duración fija. **Comunica:** progreso de lectura. **Reduced motion:** la barra se oculta (`style={prefersReducedMotion ? undefined : ...}`), el resto es CSS. **Costo:** bajo, un solo `useScroll` global. **Herramienta hoy:** Motion — correcta, no necesita GSAP.

### Hero
- Carga: título revela palabra por palabra (`wordVariants`, stagger manual por índice), subtítulo y CTAs entran con fade+y con delay fijo, indicador de scroll aparece a los 1.5s.
- Fondo: `OrganicField` (SVG de 5 paths estáticos, `stroke` fijo) con sway idle infinito (`x/y` loop de 22s) — **no tiene un "breathing" de escala ni cambio de gradiente**, solo traslación.
- Scroll: el `OrganicField` se desplaza y se desvanece (`fieldY`, `fieldOpacity`), el contenido de texto se desplaza levemente (`contentY`) — ambos ligados a `scrollYProgress` del propio Hero (`offset: ['start start','end start']`), es decir, el efecto termina apenas el Hero sale de vista.
- **Evento:** carga (secuencia) + scroll dentro del propio Hero. **Duración:** secuencia de carga ~0.2s→1.5s+. **Comunica:** apertura editorial, profundidad al hacer scroll. **Reduced motion:** toda la secuencia de entrada y el parallax se desactivan por completo (`prefersReducedMotion ? undefined : ...}` en cada motion.*) — correcto pero abrupto: el contenido aparece de golpe, sin ningún fade mínimo. **Costo:** bajo (2 `useTransform`, sin listeners manuales). **Herramienta hoy:** Motion.
- **Hallazgo #2 — el parallax del Hero no conecta con lo que sigue.** El `offset` del `useScroll` termina en `'end start'` (cuando el Hero sale del viewport), así que no hay ninguna superposición/entrega de movimiento hacia Servicios — es exactamente el "corte seco" que señala el brief en la Escena 4.

### Divisores de sección (`SectionDivider` / `CurrentLine`)
- Se usan 4 veces en `page.tsx`, una instancia de `<CurrentLine>` por cada seam entre secciones, cada una con su propio draw-in al entrar en viewport (`viewport:{once:true}`) y su propio sway idle independiente.
- **Hallazgo #1 (el más importante — es literalmente la queja del brief).** No existe ninguna línea única que atraviese la página: son 4 SVGs desconectados, cada uno de 1200×120 viewBox fijo, sin relación con el scroll global ni con los demás. No progresan con el scroll (solo se dibujan una vez al entrar en vista), no cambian de forma/dirección, no generan profundidad, no tienen ninguna relación posicional con el Hero ni con Reservas. Esto es exactamente "adorno quieto que se dibuja una vez", no "línea narrativa".
- **Reduced motion:** el draw-in se vuelve instantáneo (variants `hidden`/`visible` sin transición si `prefersReducedMotion`) — correcto pero el sway idle simplemente se apaga (bien).

### Servicios
- **Hallazgo #4.** `ServicesSection` (`src/components/sections/services/services-section.tsx`) no envuelve las tarjetas en `<Reveal>` ni en ningún `motion.*` — las tarjetas aparecen instantáneamente, sin stagger, sin desplazamiento, sin escala. Es la sección con menos movimiento de toda la landing pese to ser la primera después del Hero.
- `ServiceCard` (`service-card.tsx`): la única animación es un `motion.span` que rota el ícono +/− al abrir/cerrar (0.35s), y un CSS `hover:scale-[1.04]` sobre la imagen vía Tailwind (no Motion). La expansión de contenido (`useAutoHeight`) mide el alto real del DOM y anima la propiedad `height` con una transición CSS (`transition-[height]`), no con `layout` de Motion — funciona pero es más frágil ante cambios de contenido dinámico y no puede coordinarse con otras animaciones de la misma tarjeta.
- **Reduced motion:** el flip del ícono se degrada a instantáneo (`transition:{duration: prefersReducedMotion?0:0.35}`), el `transition-[height]` respeta la regla global `*{transition-duration:0.01ms}` de `globals.css:135-137`. **Costo:** bajo. **Herramienta hoy:** ninguna para la entrada (ese es el problema), Motion para el ícono.

### Nosotros
- Usa `<Reveal>` con `staggerChildren(0.15)` para el bloque de párrafos y `fadeUp` para el eyebrow/título vía `SectionHeading` — reveal-on-scroll estándar, una sola vez, sin relación con el resto de la página. Funciona pero es genérico.

### Profesionales
- Roster editorial: cada fila usa `<Reveal>` con `fadeUp` y `amount={0.4}` — igual que Nosotros, reveal aislado por fila, sin stagger entre filas (cada `<Reveal>` dispara independientemente según su propio scroll-into-view).

### Reservas
- `ReservasSection`: transición entre pasos del wizard con `AnimatePresence mode="wait"` + `x`-slide (16px) — es la animación más "viva" de contenido dinámico de toda la landing.
- `Calendar`: selección de día con `layoutId` compartido (shared-element transition) — bien resuelto, el único layout animation real del proyecto.
- `TimeSlots`: stagger de 0.02s al listar horarios + `whileHover`/`whileTap` en cada botón — buena microinteracción, ya usa Motion values (no listeners manuales).
- **Hallazgo #5.** No hay ninguna conexión visual entre "llegar a Reservas" y el resto de la coreografía — la sección no tiene entrada propia distinta a un `Reveal` implícito heredado de `SectionHeading`.

### Footer
- Usa `<Reveal>` con `staggerChildren(0.1)` sobre las 4 columnas — mismo patrón genérico que Nosotros/Profesionales. Sin gesto de cierre propio (la línea narrativa no "termina" en ningún lado porque no existe como línea única, ver hallazgo #1).

## Animaciones que solo ocurren una vez
Todo lo que pasa por `<Reveal>` o usa `whileInView` con `viewport:{once:true}` directamente: `CurrentLine` (draw-in), `SectionHeading`, Nosotros, Profesionales, Footer, `TimeSlots` no aplica (usa `animate` fijo, no `whileInView`). Esto es intencional para reveals de contenido (no tiene sentido re-animar texto cada vez que se vuelve a ver), pero es la razón estructural de que la página "no viva" después de la primera pasada — no hay ninguna capa de movimiento *continuo* fuera del sway idle de `CurrentLine`/`OrganicField` y la barra de progreso del header.

## Efectos que no se perciben o cuestan más de lo que aportan
- El sway idle de `OrganicField` (22s, `x`/`y` de ±10px) y de `CurrentLine` (16s, ±14px/±3px) son tan lentos y de tan poca amplitud que en la práctica son casi imperceptibles en una sesión de scroll normal — están ahí "por si acaso", no como parte de una coreografía deliberada.
- Ninguno de estos loops usa `will-change`; a esta amplitud no es necesario, pero tampoco se ha medido.

## Reduced motion — cobertura real
Correcta en todos los componentes existentes (cada uno consulta
`usePrefersReducedMotion()` y desactiva su parte), pero **no hay una prueba
automatizada ni manual documentada** que lo confirme sección por sección —
es "debería funcionar por construcción", no "se verificó". Se revisará
explícitamente en el prototipo (Fase 1).

## Costo en mobile
No hay ninguna rama de código que distinga mobile de desktop para motion —
todo corre igual en ambos. No hay detección de capacidad de dispositivo
(`useMotionCapabilities` no existe). El `OrganicField` (5 paths SVG con
opacidades) y el parallax del Hero son baratos (`transform`/`opacity`
puros), así que el riesgo real hoy es bajo, pero también significa que no
hay ninguna reducción deliberada de capas en mobile como pide el brief —
simplemente no hay suficientes capas todavía para que importe.

## Correcciones de un cross-check independiente

Un segundo pase (agente de exploración separado) confirmó todo lo de
arriba y sumó lo que sigue:

- **`use-active-section.ts`** usa su propio `IntersectionObserver`
  (`rootMargin: -35% 0px -55% 0px`) para saber qué sección está activa, y
  `header.tsx` lo consume para el subrayado del nav — es un tercer
  mecanismo de observación de scroll (junto a `useScroll()` y el
  `whileInView` de `Reveal`) a tener en cuenta si se agrega un cuarto
  (la línea narrativa).
- **El menú mobile del header** (`header.tsx:107-138`) tiene su propio
  `AnimatePresence` + `motion.div` de alto/opacidad — no estaba listado
  como pieza propia en la sección de Header más arriba.
- **`skeleton.tsx`** usa `animate-pulse` de Tailwind — la única animación
  CSS por keyframes (no Motion) de todo el proyecto. Solo se usa en el
  panel admin, sin relevancia para la landing pública.
- Sección/orden confirmado en `page.tsx`: Header → Hero → Divider →
  ServicesSection → Divider(flip) → Nosotros → Divider → Profesionales →
  Divider(flip) → ReservasSection → Divider → Footer.
- No hay `tailwind.config.*` — todo vía `@theme inline` en
  `globals.css:77-119`, sin breakpoints/container custom. Los tokens
  nuevos de motion no tienen que seguir ninguna convención previa más que
  el propio bloque `:root` de `globals.css:69-74`.
- `docs/product-completion/CURRENT-STATE-AUDIT.md` ya mencionaba "Landing
  y motion" como tarea pendiente — este trabajo no es una sorpresa, ya
  estaba anticipado en el backlog.

## Conclusión de la auditoría

El diagnóstico del brief es acertado y ahora está respaldado con evidencia
concreta: existe una base técnica correcta (Motion bien instalado, tokens
de easing/duración, hook de reduced motion robusto, un caso real de layout
animation, un parallax de Hero ya scroll-linked) pero **cero coreografía
entre secciones**. Los 5 hallazgos numerados arriba son exactamente los 5
huecos que hay que cerrar, en este orden de impacto:

1. `CurrentLine`/`SectionDivider` son decorativos y desconectados — no hay
   línea narrativa real (la queja más citada del brief).
2. El parallax del Hero no entrega movimiento hacia Servicios — corte seco.
3. `useAutoHeight` es un candidato a reemplazar por `layout` de Motion en
   la expansión de tarjetas, para poder coordinarla con el resto.
4. Servicios no tiene ninguna entrada animada — la sección más "muerta".
5. Reservas no tiene una transición de llegada propia.

**Herramienta recomendada para la Fase 1 (prototipo):** Motion alcanza
para Hero + transición a Servicios + tarjetas (Escenas 1, 2, 4, 5 del
brief) sin necesitar GSAP — su `useScroll`/`useTransform`/`useSpring` ya
está probado en este proyecto (header, Hero) y cubre scroll-linked motion
sin una segunda librería. GSAP + ScrollTrigger se evalúa recién si la
línea narrativa (Escena 3) necesita un `path` con recorrido variable
punto-a-punto que `pathLength` de Motion no pueda expresar razonablemente
— eso se decide *durante* el prototipo, no antes, tal como pide el brief.

---

## Addendum 2026-08-20 — el hueco del método: qué se VE antes de que algo se mueva

Esta auditoría midió con cuidado qué se mueve, cuándo y con qué easing, y no
registró en ningún lado que **el HTML que salía del servidor era invisible**.

Motion resuelve `initial` en el primer render y lo escribe como `style`
inline (`framer-motion/dist/es/motion/utils/use-visual-state.mjs` →
`render/html/use-props.mjs`). Eso vale también para el label de una variante,
así que tanto `initial={{opacity:0,...}}` como `initial="hidden"` con
`variants` salen del servidor con `opacity:0`. Medido sobre el HTML servido:
**41 elementos**, incluidas las seis palabras del `<h1>`, el subtítulo, la
fila de CTAs, la imagen del hero y el nombre del negocio en el header. La
página no se veía hasta que el navegador bajaba, parseaba e hidrataba el
bundle — en un teléfono con datos móviles entrando desde el link de la bio,
segundos de pantalla vacía con el HTML y el CSS ya descargados.

`hero-reduced-safe` no lo tapaba: esa regla vive dentro de
`@media (prefers-reduced-motion: reduce)`, o sea que no aplica para la enorme
mayoría de las visitantes.

**Qué cambió.** La secuencia de entrada del Hero y del wordmark del header
pasó a CSS (`.swan-enter` en `globals.css`), con los mismos delays,
duraciones y easings — `--ease-fluid` y `--ease-soft` ya eran `EASE_FLUID` y
`EASE_SOFT`, así que no hay un número duplicado. Una animación CSS corre en
el primer paint, sin esperar JS. `Reveal` sigue con Motion (necesita el
observer) pero ahora marca `.reveal`, y `@media (scripting: none)` lo
descubre cuando no hay JavaScript en absoluto.

También se corrigió que el reset de reduced-motion aplastaba
`animation-duration` y **no** `animation-delay`: con `fill-mode: both` y un
delay de 940ms, alguien con "reducir movimiento" veía el badge del hero
invisible casi un segundo.

**La lección de método, que es lo que importa para la próxima:** una
auditoría de movimiento que sólo mira transiciones no ve el estado inicial
que esas transiciones dejan pintado en el servidor. La pregunta que faltaba
es *"si el JavaScript no llega nunca, ¿qué se ve?"*. Ahora la contestan dos
tests de Playwright (`test.describe('sin JavaScript')` en
`tests/landing.spec.ts`), uno de los cuales revisa el HTML servido y falla si
vuelve a aparecer un `opacity:0` inline arriba del pliegue.

**Lo que queda con la misma asimetría, a sabiendas:**
`usePrefersReducedMotion` devuelve `false` en el servidor —es la única
respuesta posible— así que todo componente que ramifique sobre ese hook
prerenderiza la rama animada. Hoy eso sólo afecta a cosas que están debajo
del pliegue o detrás de una interacción (`reservas-section`, `time-slots`,
`toast`, `animated-line`), y el reset CSS de reduced-motion las cubre al
hidratar.
