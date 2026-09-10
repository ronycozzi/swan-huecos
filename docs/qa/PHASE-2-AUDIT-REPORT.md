# Swan Estética — Product Completion Program, Fase 2

## Mobile · QA · Bug Hunt · Polish · Release Candidate

Fecha: 2026-08-06/07. Alcance explícito de esta fase: **sin nuevas
funcionalidades, sin cambios de arquitectura, sin reescritura de backend** —
solo llevar el producto existente a calidad de producción.

---

> ## ⚠ Esto es una foto del 2026-08-06/07, no el estado actual
>
> Se deja como registro de esa fase, sin reescribirlo: un informe fechado que
> se edita para que siga pareciendo cierto deja de ser un registro. Pero leído
> hoy sin este aviso, describe mal el proyecto — sobre todo la lista de
> "Pendiente" del final, que ya no lo está en su mayoría.
>
> **Al 2026-08-10, de esa lista de pendientes:**
>
> | Ítem de aquel informe | Hoy |
> |---|---|
> | `TZ` no configurada | Hecho — `ENV TZ=America/Argentina/Buenos_Aires` en el `Dockerfile` |
> | Sin framework E2E | Playwright agregado (fuera de estos commits) |
> | Reprogramar no es atómico | Hecho — `rescheduleAppointmentAtomic` en `src/lib/actions/booking.ts` |
> | Horas de hoy ya pasadas se ven disponibles | Hecho — `includeElapsedToday` en `engine.ts`, apagado para el flujo público |
> | Botones de fila del admin hechos a mano | Hecho — consolidados en el `Button` compartido |
> | Sin imagen de Open Graph | Hecho — `src/app/opengraph-image.tsx` |
> | Contenido real de negocio | **Sigue pendiente.** Ver `/admin/publicacion`, que lo lista leyendo el estado real |
>
> Donde el texto de abajo diga "22 tests" o "22/22", eran 22 **en esa fecha**.
> Hoy son 82. El estado vigente no vive en este archivo: vive en
> `/admin/publicacion` para el contenido, y en `npm test` para el código.

---

## 1. Metodología y límites honestos de este entorno

Esta auditoría combinó dos fuentes de evidencia:

1. **8 agentes de auditoría de código en paralelo**, cada uno con lectura
   completa (no solo grep) de los archivos relevantes a su dominio:
   responsive/CSS, accesibilidad, código muerto/duplicado, cobertura de
   testing, lógica del flujo de reservas, consistencia visual del admin,
   performance, y SEO/datos estructurados.
2. **Verificación directa en navegador** hecha por mí: overflow horizontal
   real (vía DOM, no captura visual) en los 12 breakpoints pedidos
   (320/360/375/390/414/430/768/820/1024/1280/1440/1920) sobre la landing
   pública, más una verificación puntual del calendario mensual del admin en
   375px y un smoke-test del flujo de reserva.

**Lo que NO pude verificar en este entorno** (decirlo explícitamente en vez
de asumir que está bien, por regla del propio brief):

- **Capturas de pantalla reales**: el panel del navegador no estuvo visible/
  compuesto en ningún momento de esta sesión — todo lo "responsive" se
  verificó por `scrollWidth`/`getBoundingClientRect` vía JS, no por
  inspección visual pixel a pixel. Es evidencia real (E4, prueba controlada),
  pero no reemplaza mirar la pantalla.
- **Lighthouse / Core Web Vitals reales** (LCP, CLS, INP): no hay Chrome
  DevTools ni Lighthouse disponibles acá. El hallazgo de performance es
  100% auditoría de código (patrones correctos/incorrectos), no métricas
  medidas.
- **Dispositivos táctiles reales, lectores de pantalla reales** (NVDA/VoiceOver):
  los hallazgos de accesibilidad son de código (ARIA, contraste calculado por
  fórmula WCAG, foco) — no una sesión real con un lector de pantalla.
- **El flujo de reserva completo con navegador real**: al automatizar clics
  con JS encontré comportamiento intermitente al avanzar de paso (a veces
  "Continuar" no avanzaba pese a que el servicio ya estaba seleccionado). No
  pude confirmar si es un bug real o un artefacto conocido de esta
  herramienta de automatización con animaciones (ya documentado como
  problema recurrente en este proyecto). **Recomiendo que reserves un turno
  de prueba vos mismo en un navegador real antes de dar por cerrado el flujo.**
- **Concurrencia real** (dos reservas simultáneas de verdad, no inferidas):
  el código está verificado como correcto (índice único parcial en Postgres +
  transacción Serializable), pero no se ejecutó una prueba de carga real.
- **Variable de entorno `TZ` en producción**: no hay forma de verificar esto
  desde el repo — depende de tu hosting real.

---

## 2. Bugs y riesgos encontrados — y qué se hizo con cada uno

### Corregidos en esta fase

| # | Hallazgo | Severidad | Archivo(s) | Qué se hizo |
|---|---|---|---|---|
| 1 | `/admin/**` era rastreable/indexable por buscadores (sin `disallow`, sin `noindex`) | Alta | `src/app/robots.ts`, `src/app/admin/(panel)/layout.tsx`, `src/app/admin/login/layout.tsx` (nuevo) | `robots.ts` ahora bloquea `/admin`; se agregó `metadata.robots.index=false` en ambos layouts del admin. Verificado en navegador: `<meta name="robots" content="noindex, nofollow">` presente. |
| 2 | `Modal` sin trampa de foco — Tab escapaba al fondo de la página; sin restaurar foco al cerrar | Alta (bloquea teclado/lector de pantalla) | `src/components/ui/modal.tsx` | Trampa de foco real (Tab/Shift+Tab cicla dentro del diálogo), guarda y restaura el elemento con foco previo al cerrar. |
| 3 | `Drawer` sin trampa de foco, sin foco inicial, sin nombre accesible cuando no tiene `title` | Alta | `src/components/ui/drawer.tsx` | Mismo patrón de trampa/restauración de foco que Modal; `aria-labelledby`/`aria-label` correctos; botón de cerrar siempre visible (antes solo aparecía si había `title`). |
| 4 | `Modal` sin `max-height`/scroll — contenido largo se cortaba en pantallas bajas (móvil apaisado, teclado abierto) | Alta | `src/components/ui/modal.tsx` | El panel ahora es `max-h-[calc(100vh-2rem)] flex flex-col`, con header/footer fijos y solo el contenido con `overflow-y-auto`. |
| 5 | `Checkbox`: el mensaje de error no se anunciaba a lectores de pantalla (sin `aria-describedby`) | Media-alta | `src/components/ui/checkbox.tsx` | Se agregó `id` al mensaje de error + `aria-describedby` en el input; también foco visible con `focus-visible:outline`. |
| 6 | Calendario de reservas (`layoutId`) y grilla de horarios animaban sin respetar "reducir movimiento" del sistema operativo — único lugar del código que rompía esa convención ya establecida en todo el resto del proyecto | Media (accesibilidad de movimiento, en el flujo de conversión principal) | `src/components/sections/reservas/calendar.tsx`, `time-slots.tsx` | Se agregó `usePrefersReducedMotion()` y se gatearon todas las animaciones (igual que en el resto del sitio). |
| 7 | Botones táctiles por debajo de 44px en el flujo de reserva pública y en el admin (nav mensual del calendario público, nav del calendario admin, hamburguesa del admin, hamburguesa del header público) | Media | `calendar.tsx` (reservas), `admin/calendar-nav.tsx`, `admin/admin-mobile-nav.tsx`, `sections/header.tsx` | Se llevaron a 44×44px (`h-11 w-11`), y se agregó `focus-visible` donde faltaba. |
| 8 | Modal de reprogramar turno: los inputs de fecha/hora usaban `grid-cols-2` fijo — angostos en un modal `max-w-md` sobre un teléfono | Media | `src/components/admin/appointment-reschedule-dialog.tsx` | `grid-cols-1 sm:grid-cols-2`. |
| 9 | Contraste de color bajo el mínimo WCAG AA 4.5:1 en tres lugares: `text-secondary` sobre `bg-secondary` (~3.6:1), el estado "pendiente" del calendario (~3.3:1), el estado "disponible" (~4.25:1, límite) | Media (afecta lectura para baja visión en textos reales, no solo teoría) | `src/app/globals.css` | Se oscurecieron `--text-secondary`, `--state-pending`, `--state-available`, `--state-busy` (con margen extra). Verificado por cálculo WCAG real (fórmula de luminancia relativa), no a ojo — quedan en 4.9:1 / 4.6:1 / 6.2:1 / 5.8:1 respectivamente. El fondo de cada estado (el "tinte" claro detrás del texto) no se tocó, solo el color de texto/ícono. |
| 10 | Flujo de reserva: si `createHold`/`createAppointment` fallaban por un problema de red (no por conflicto de horario), la promesa rechazada dejaba el botón trabado en "Verificando…"/"Confirmando…" para siempre, sin mensaje de error | **Alta — bug real de UX en el camino de conversión** | `src/components/sections/reservas/reservas-section.tsx` | Se envolvieron ambas llamadas en `try/catch/finally`; ahora un fallo de red muestra un mensaje claro y libera el botón, en vez de congelar la UI. |
| 11 | Ni `createHold` ni `createAppointment` rechazaban una fecha/hora ya pasada del lado del servidor — solo el calendario del cliente la ocultaba visualmente. Un llamado directo a la acción del servidor (bypaseando la UI) podía crear un turno con fecha vencida | Media (integridad de datos / abuso) | `src/lib/actions/booking.ts`, `src/lib/actions/hold.ts` | Se agregó el rechazo server-side (`startsAt < ahora` → `invalid`), solo para el flujo público (`source !== 'admin'`, ya que el admin puede necesitar cargar un turno retroactivo real). Los 22 tests de integración siguen pasando. |
| 12 | Datos estructurados (JSON-LD): faltaban `sameAs` (Instagram, ya cargado en el CMS pero no usado acá), `priceRange` (los precios ya existen en el modelo de Servicio) y `addressCountry` | Media (SEO/Google) | `src/components/structured-data.tsx`, `src/app/page.tsx` | Se agregaron los tres, derivados de datos reales que ya existían (nada inventado). |
| 13 | Metadata: sin `alternates.canonical`; `openGraph.locale` era `es` genérico en vez de `es_AR` (el negocio es de Argentina, confirmado por otro comentario ya existente en el código sobre huso horario) | Baja-media (SEO) | `src/app/layout.tsx` | Agregado `canonical: "/"`; `locale: "es_AR"`. |
| 14 | Foto de cada servicio con `alt=""` — perdía valor en búsqueda de imágenes pese a tener contenido visual único (no solo texto redundante) | Baja | `src/components/sections/services/service-card.tsx` | `alt={service.name}`. |
| 15 | Inconsistencia visual: 2 páginas del admin (`horarios`, `contenido`) usaban un estilo de `h2` distinto (serif grande) al que definió hoy el Dashboard rediseñado (mono/tracked, discreto) | Baja-media (consistencia, pedida explícitamente en el brief: "todo el panel debe sentirse como un único producto") | `src/app/admin/(panel)/horarios/page.tsx`, `contenido/page.tsx` | Unificado a la convención nueva del Dashboard. |
| 16 | Dos estados vacíos usaban un `<p>` suelto en vez del componente `EmptyState` ya establecido en el resto del admin | Baja | `horarios/page.tsx`, `src/components/admin/availability-preview.tsx` | Reemplazados por `EmptyState` dentro de su contenedor `border bg-surface-solid`, igual que el resto del panel. |
| 17 | Código muerto: `RadioGroup` (0 consumidores reales), `StatusIndicator` (0 consumidores), `getAppointmentWithRelations` (0 consumidores) | Baja (deuda técnica, no bug) | `src/components/ui/radio-group.tsx` (borrado), `status-indicator.tsx`, `src/lib/queries/admin-calendar.ts` | Eliminados. Confirmado por grep de todo `src/` antes de borrar. |
| 18 | Lógica de fecha ISO local duplicada en 3 archivos distintos (`calendar-range.ts`, `reservas-section.tsx`, `fixtures.ts`) | Baja | Los tres archivos | Los dos duplicados ahora llaman a la única implementación en `calendar-range.ts`. |

### Verificados y confirmados correctos (no eran bugs)

- El índice único parcial de Postgres que impide doble-reserva en el mismo
  horario **sí existe** en la migración inicial y **sí se usa** — no era solo
  un plan.
- Cancelar un turno libera el horario de inmediato para volver a reservarlo
  — confirmado en código, no solo supuesto.
- Las 5 secciones de la landing con `'use client'` que parecían candidatas a
  ser Server Components en realidad tienen una razón real (estado de
  interacción, animaciones con scroll) — solo 3 (`Nosotros`, `Profesionales`,
  `Footer`) son mayormente contenido estático que termina siendo cliente
  solo por un efecto decorativo de scroll; no se tocó (es un cambio de
  arquitectura de componentes, fuera de alcance de esta fase).
- No hay imágenes con `next/image` mal configuradas, no hay librerías
  pesadas importadas de más, las consultas a la base de datos ya corren en
  paralelo donde correspondía.
- Cero `console.log`, cero `TODO`/`FIXME` sueltos, cero `any` en código
  escrito a mano (todo el código generado por Prisma queda fuera de esa
  cuenta, como corresponde).

### Pendiente — y por qué no se tocó en esta fase

Estos son reales, están documentados con evidencia, pero **no se corrigieron**
porque exceden el alcance ("sin nuevas funcionalidades/arquitectura/reescritura
de backend") o dependen de algo que solo vos podés aportar:

- **Variable `TZ` no configurada en el hosting real.** El motor de
  disponibilidad no maneja huso horario explícito (documentado a propósito
  en el propio código como límite de alcance). Si el servidor de producción
  no tiene `TZ=America/Argentina/Buenos_Aires`, todos los horarios podrían
  quedar desplazados 3 horas respecto del reloj real de Argentina, de forma
  silenciosa. **Esto depende 100% de la configuración de tu hosting, no del
  código** — hay que fijarlo ahí antes de un deploy real.
- **Sin framework de E2E** (Playwright/Cypress). Hay 22 tests reales
  (unitarios + integración contra Postgres real), pero cero tests de
  navegador de punta a punta. Instalar y configurar uno es una pieza de
  infraestructura nueva — se las marco como recomendación fuerte para antes
  de escalar el equipo, no algo que instalé sin que me lo pidas.
- **Reprogramar un turno no es atómico**: primero crea el turno nuevo, después
  cancela el viejo, en dos escrituras separadas. Ya está documentado a
  propósito en el propio código como "riesgo aceptado" — arreglarlo bien
  significaría envolver dos acciones de servidor en una sola transacción,
  que es un cambio de arquitectura del flujo de reprogramación, no un
  parche cosmético.
- **El calendario de servicios sigue mostrando horarios de "hoy" ya pasados
  como disponibles** (por ejemplo, a las 17 h todavía se ve el turno de las
  10 h como libre). El bloqueo real ya existe del lado del servidor (ver
  ítem 11 arriba) — nadie puede reservar ese horario vencido aunque lo vea
  — pero la vista sigue siendo confusa. Arreglar la vista implica tocar el
  motor de disponibilidad central (`engine.ts`), que tiene sus propios tests
  dedicados; lo dejo señalado en vez de tocarlo sin una pasada de tests más
  cuidadosa.
- **Botones de acciones en las tablas del admin** (Confirmar/Completado/
  No-show/Cancelar/Editar/etc., ~15 lugares) están armados a mano en vez de
  reusar el componente `Button` compartido — funcionan bien, pero no tienen
  el mismo estado de foco que el resto del sitio, y son un poco chicos para
  dedo. Es un rediseño real de esos 5 archivos, muy visible pero grande;
  quedó fuera de esta pasada por volumen, señalado para una fase de admin
  dedicada (ya extendí hoy el Dashboard con este mismo criterio — el resto
  del panel podría seguir el mismo camino).
- **Imagen de Open Graph** para que los links compartidos por WhatsApp/
  Instagram muestren una vista previa — necesita un asset real, no puedo
  inventarlo.
- **Contenido real de negocio** (WhatsApp, dirección, horarios, nombres de
  profesionales, precios): sigue siendo placeholder, tal como ya está
  documentado — es tu tarea de carga vía `/admin`, no un bug.

---

## 3. Responsive — resultado de los 12 breakpoints

Landing pública: **sin overflow horizontal en ningún breakpoint** (320px a
1920px, verificado por `scrollWidth` vs `clientWidth`). El Hero usa `svh`
correctamente (evita el bug de la barra de Safari en iOS). Los elementos
decorativos (parallax, blobs) están correctamente contenidos por
`overflow-hidden` en cada sección.

Calendario mensual del admin: confirmado por medición real que a 375px cada
celda del día queda en ~46px de ancho — no rompe (no hay scroll horizontal),
pero es una grilla de 7 columnas apretada en un teléfono. No lo rediseñé
(cambiar la grilla del calendario es un rediseño de layout, no un parche);
lo marco como el punto más flojo del admin en mobile.

---

## 4. Verificación final ejecutada

- `npx tsc --noEmit` → limpio, sin errores.
- `npm run lint` (ESLint) → limpio, sin errores ni warnings.
- `npm run build` (Next.js/Turbopack) → build de producción exitoso, todas
  las rutas compilan.
- `npx vitest run` → **22/22 tests pasando**, incluidos los tests de
  integración contra la base de datos real (motor de disponibilidad,
  creación de turnos, rate limiting, validación) — sin regresiones tras los
  cambios de esta fase.
- Navegador real: confirmado por DOM que `/admin` y `/admin/login` sirven
  `<meta name="robots" content="noindex, nofollow">`; confirmado que el
  Dashboard, la landing y el flujo de reserva siguen renderizando sin
  errores de consola.

---

## 5. Veredicto de Release Candidate

**¿Le entregarías este producto a un cliente que pagó por él?**

**Con matices: sí para el producto en sí, no todavía para un deploy a
producción sin que vos hagas dos cosas primero.**

El producto — landing, motor de reservas, panel administrativo — está
sólido: la protección contra doble-reserva es real (constraint de base de
datos, no solo un chequeo de la app), la seguridad tiene rate limiting y
validación server-side genuina, la cobertura de tests es real donde existe
(no simulada), y esta fase cerró bugs de accesibilidad que sí bloqueaban a
usuarios reales de teclado/lector de pantalla, un bug de UX real que dejaba
la reserva trabada ante un fallo de red, y una laguna real de seguridad de
indexación (`/admin` rastreable).

Lo que impide un "sí" sin condiciones:

1. **No configuraste `NEXT_PUBLIC_SITE_URL` ni `TZ` en un entorno real
   todavía** — sin esto, un deploy hoy mismo tendría URLs canónicas/SEO
   apuntando a `localhost` y, potencialmente, horarios desplazados. Esto es
   una acción tuya de 5 minutos en el panel de tu hosting, no una tarea de
   código.
2. **El flujo de reserva de punta a punta no se probó con un navegador real
   por un humano en esta sesión** — la automatización de este entorno tuvo
   comportamiento intermitente que no pude atribuir con certeza a un bug
   real vs. una limitación de la herramienta. Te pido específicamente que
   reserves un turno de prueba vos mismo antes de considerar esto cerrado.
3. **Contenido real de negocio sigue siendo placeholder** — esto ya lo
   sabías y dijiste que lo cargás vos; lo repito acá solo porque literalmente
   nadie podría reservar un turno con un profesional llamado
   "[Nombre profesional 1]".

Ítem por ítem: si hacés esas dos verificaciones (config de hosting +
reservar un turno de prueba) y cargás el contenido real, no veo motivo para
no lanzarlo.
