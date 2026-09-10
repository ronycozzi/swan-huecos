# Swan Estética — Auditoría de estado actual (Bloque 0)

Fecha: 2026-08-06. Generado leyendo el repositorio y la base de datos reales — no de memoria ni del resumen previo. Este documento es el gate antes de tocar comportamiento, según lo pedido: nada de lo que sigue se implementa en esta pasada.

> ⚠ **Superado. Pese al título, esto no describe el estado actual** — es la foto del 2026-08-06 que sirvió de punto de partida al programa de completitud, y se deja como registro de dónde se arrancó. Casi todo lo que abajo figura como faltante ya existe: `/admin/servicios`, `/admin/profesionales`, `/admin/horarios`, `/admin/contenido`, `/admin/calendario`, `/admin/cuenta` y `/admin/publicacion` están todos implementados, y las 3 migraciones que menciona hoy son 7. Para el estado real: `/admin/publicacion` (contenido y configuración), `npm test` (código), `git log` (qué cambió y por qué).

## 1. Rutas reales

| Ruta | Tipo | Protegida | Implementación |
|---|---|---|---|
| `/` | Server Component, `dynamic = 'force-dynamic'` | No | `src/app/page.tsx` — compone Header, Hero, ServicesSection, Nosotros, Profesionales, ReservasSection, Footer. Servicios/profesionales vienen de `getActiveServices()`/`getProfessionals()` (`src/lib/queries/catalog.ts`). |
| `/admin/login` | Client Component | No (es el login) | `src/app/admin/login/page.tsx` + `actions.ts` (`loginAction` con `next-auth`'s `signIn`). |
| `/admin` | Server Component | Sí | `src/app/admin/(panel)/page.tsx` — dashboard vía `getDashboardMetrics()` (`src/lib/queries/admin-dashboard.ts`). |
| `/admin/reservas` | Server Component | Sí | `src/app/admin/(panel)/reservas/page.tsx` — tabla de `Appointment` con acciones `markCompleted` / `markNoShow` / `cancelAppointment` (`src/lib/actions/admin-appointments.ts`). |
| `/api/auth/[...nextauth]` | Route handler | — | Re-exporta `handlers` de `src/auth.ts`. |
| `/robots.txt`, `/sitemap.xml`, `/icon.svg` | Metadata routes | No | `src/app/robots.ts`, `sitemap.ts`, `icon.svg`. |

**Protección real verificada**: `src/proxy.ts` (convención Next 16, antes `middleware.ts`) usa `src/auth.config.ts` — subset edge-safe sin Prisma/bcrypt — para redirigir `/admin/*` no autenticado a `/admin/login`. La config completa (con el provider de Credentials, que sí usa Prisma+bcrypt) vive en `src/auth.ts` y solo se evalúa en runtime Node (Server Actions, route handler). Cada Server Action administrativa además llama `requireAdmin()` internamente — no depende solo de que el middleware haya bloqueado la página.

**No existen todavía**: `/admin/servicios`, `/admin/profesionales`, `/admin/horarios`, `/admin/contenido`, ninguna vista de calendario, ningún endpoint público más allá de los Server Actions de `lib/actions/booking.ts`.

## 2. Modelos de datos — activos vs. sin uso

Schema en `prisma/schema.prisma`, 3 migraciones aplicadas (`20260806174054_init`, `20260806180000_client_phone_unique`, `20260806181500_professional_specialty_visibility`).

**Activos (con lectura y escritura real desde código de aplicación):**

- `User` — autenticación (`src/auth.ts`, seed crea 1 admin).
- `Professional` — leído por `catalog.ts`, `booking.ts`; sin mutación desde UI (solo seed).
- `Service` — ídem.
- `ProfessionalService` — join leído por `catalog.ts` y `availability/engine.ts`.
- `BusinessHours` — leído por `availability/engine.ts`; sin mutación desde UI.
- `ProfessionalAvailability` — ídem.
- `Client` — creado (upsert por `phone`) en `booking.ts` al confirmar una reserva.
- `Appointment` — entidad central; creado en `booking.ts`, actualizado en `admin-appointments.ts`, leído en dashboard y en `availability/engine.ts` para calcular solapamiento.
- `AuditLog` — escrito por las 3 acciones de `admin-appointments.ts`; sin pantalla de lectura (no hay `/admin/auditoria` todavía, solo se puede consultar por SQL).

**Modelados pero sin lógica de aplicación (ninguna ruta ni Server Action los lee o escribe):**

- `AvailabilityException` — el motor de disponibilidad (`engine.ts`) SÍ lo lee (líneas que resuelven excepción de negocio y de profesional), pero no hay ninguna forma de crear una excepción salvo INSERT manual. Es "activo en lectura, inexistente en escritura".
- `AppointmentHold` — declarado en el schema, cero referencias en `src/lib` o `src/app`. Ninguna lógica de creación, expiración o limpieza.
- `Location` — cero referencias fuera del schema.
- `Notification` — cero referencias fuera del schema.
- `SiteContent` — cero referencias; el contenido editable real vive hardcodeado en `src/lib/data/site-content.ts` (un objeto TS estático, no una tabla).
- `SiteImage` — cero referencias.
- `SystemSetting` — cero referencias.

## 3. Componentes existentes

**Sistema de diseño (`src/components/ui/`):** `Button`, `Card` (con `hoverLift` opcional), `Container`, `Tag`, `SectionHeading`, `Reveal` (wrapper de scroll-reveal sobre `motion/react`), `CurrentLine` (motivo de marca — trazo animado con sway continuo), `SectionDivider`.

**No existen todavía** (pedidos explícitamente en Bloque 1): `Input`, `Select`, `Textarea`, `Checkbox`, `Radio`, `Badge` (existe `Tag`, que cumple un rol similar pero no fue diseñado como "badge" semántico de estado), `Modal`, `Drawer`, `Toast`, `Tabs`, `Table` (la tabla de `/admin/reservas` es HTML plano sin componente reutilizable), `EmptyState`, `ErrorState`, `Skeleton`, primitivas de calendario reutilizables (`Calendar` existe pero está acoplado 1:1 al flujo de reserva pública, no es una primitiva genérica), `Status indicator` (existe `slot-visuals.tsx` con el mismo propósito pero acoplado a reservas), `Confirm dialog` (las acciones admin ejecutan directo sin confirmación — riesgo real, ver §6).

Los formularios existentes (login, datos de reserva) usan `<input>`/`<textarea>` nativos con clases Tailwind repetidas inline (`inputClass` duplicada en `reservas-section.tsx`), no un componente `Input` compartido — esto es deuda de duplicación real, no solo ausencia de catálogo.

**Secciones públicas (`src/components/sections/`):** `header.tsx`, `hero.tsx`, `nosotros.tsx`, `profesionales.tsx`, `footer.tsx`, `services/services-section.tsx` + `service-card.tsx`, `reservas/reservas-section.tsx` + `calendar.tsx` + `time-slots.tsx` + `slot-visuals.tsx`.

**Backend/lógica:** `lib/db.ts` (singleton Prisma con `@prisma/adapter-pg`), `lib/availability/engine.ts` + `time.ts`, `lib/actions/booking.ts`, `lib/actions/admin-appointments.ts`, `lib/queries/catalog.ts` + `admin-dashboard.ts`.

## 4. Deuda funcional

1. **Servicios y profesionales solo editables por seed/SQL** — no hay `/admin/servicios` ni `/admin/profesionales`. Bloquea el criterio de aceptación "la dueña puede operar sin tocar código".
2. **`AvailabilityException` sin UI de escritura** — el motor la respeta si existe, pero cargarla hoy requiere `INSERT` manual.
3. **`AppointmentHold` sin ciclo de vida** — la política actual es confirmación inmediata (`confirmationMode: 'automatic'`); esto es válido como decisión de producto para slots verdes, pero dejó a `AppointmentHold` como tabla muerta, contradiciendo el estado "naranja/pendiente" que la UI pública sigue anunciando en `slot-visuals.tsx` (los labels `pending`/`Pendiente` existen en el código pero el motor de disponibilidad (`engine.ts`) solo devuelve `'available' | 'busy'` — nunca `'pending'`. Es UI que promete un estado que el backend no produce.
4. **Sin vista de calendario** — `/admin/reservas` es una tabla plana ordenada por fecha, sin vistas día/semana/mes ni filtros por profesional/servicio/estado.
5. **Sin creación manual de turnos ni reprogramación desde admin** — las únicas acciones son completar/no-show/cancelar sobre turnos ya creados por el flujo público.
6. **Notificaciones no implementadas** — no hay botón de WhatsApp en la pantalla de éxito de la reserva pública (se retiró deliberadamente en una iteración anterior por no tener un número real — decisión correcta en su momento, pero significa que el Bloque 11 empieza en cero, no a medio camino).
7. **CMS inexistente** — Nosotros, footer, CTAs, copy del Hero: todo hardcodeado en `site-content.ts`. `SiteContent`/`SiteImage`/`SystemSetting` están vacíos.

## 5. Deuda visual

1. Catálogo de componentes incompleto (§3) — cada pantalla nueva de admin tendería a reinventar inputs/tablas/badges si no se resuelve antes del Bloque 4.
2. No hay `Skeleton`/estado de carga consistente — `reservas-section.tsx` sí tiene un estado "Consultando disponibilidad…" ad hoc (texto plano), pero no es un patrón reutilizable.
3. No hay `EmptyState` ni `ErrorState` como componentes — cada pantalla que los necesitó (ej. "No hay turnos para hoy") escribió su propio párrafo suelto.
4. No hay `Toast` — las acciones admin (completar/cancelar/no-show) mutan y revalidan la página vía `revalidatePath`, sin confirmación visual más allá del cambio de estado en la tabla. Funciona, pero no da feedback explícito de "acción realizada".
5. Densidad visual y tamaños de control no están formalizados como tokens — existen los tokens de color/tipografía/motion en `globals.css`, pero no hay escala de spacing ni tamaños de control (`sm`/`md`/`lg`) documentados o aplicados consistentemente entre landing y admin.

## 6. Deuda de seguridad

1. **Sin rate limiting** en `createAppointment` (booking.ts) ni en el login — un script podría spamear reservas o intentar fuerza bruta de contraseña sin fricción.
2. **Sin `Confirm dialog`** en acciones administrativas destructivas/irreversibles (cancelar un turno es un solo click, sin confirmación) — riesgo de acción accidental por parte del staff.
3. **Sin sanitización explícita de inputs de texto libre** (`notes`, `email`) más allá de lo que Prisma/Postgres hacen por defecto vía parametrización — no hay validación de longitud máxima ni normalización de formato de teléfono.
4. **CSRF**: Next.js Server Actions tienen protección CSRF nativa (Origin header check) — no se agregó nada adicional, pero tampoco se verificó explícitamente en este proyecto.
5. **Logs**: no hay una política explícita de qué se loguea; hoy no se loguea nada más allá de `AuditLog` (que es correcto, no contiene datos sensibles), pero tampoco hay logging de intentos de login fallidos o de conflictos de reserva (`P2002`/`P2034`), lo que dificultaría detectar abuso.
6. **`AUTH_SECRET`** de desarrollo vive en `.env` versionable localmente (está en `.gitignore`, correcto) pero también aparece en texto plano en el PDF/artifact de estado generado en la sesión anterior junto con la contraseña del admin de desarrollo — aceptable para un entorno 100% local, pero debe recordarse rotar antes de cualquier entorno compartido o de producción.

## 7. Deuda de testing

No existe ningún test — ni unitario, ni de integración, ni end-to-end. Cero archivos `*.test.ts`, `*.spec.ts`, o configuración de Vitest/Playwright en el repo. Todo lo verificado hasta ahora (motor de disponibilidad, transacción de reserva, auth, dashboard) fue probado manualmente contra Postgres real en esta sesión, no mediante suite automatizada. Esto es exactamente la brecha que señala el brief: "no afirmar cobertura sin tests reales" — hoy la cobertura es 0%.

## 8. Dependencias (estado real de `package.json`)

Producción: `@prisma/adapter-pg`, `@prisma/client`, `bcryptjs`, `clsx`, `motion`, `next@16.3.0`, `next-auth@5.0.0-beta.32`, `pg`, `react@19.2.8`, `react-dom@19.2.8`.
Desarrollo: `@tailwindcss/postcss`, `@types/*`, `dotenv`, `eslint@9` + `eslint-config-next` + `eslint-config-prettier`, `prettier`, `prisma`, `tailwindcss@4`, `tsx`, `typescript`.

Notas: `next-auth` sigue en beta (`5.0.0-beta.32`) — normal para Auth.js v5 hoy, pero es una dependencia a vigilar antes de producción. No hay librería de testing instalada todavía (Vitest/Playwright pendientes del Bloque 14). No hay librería de rate limiting instalada.

## 9. Riesgos

1. **Riesgo de proceso — cero commits.** El repositorio entero (landing, backend, auth, admin) está sin historial de git: `git log` reporta que la rama `main` no tiene ningún commit. La regla 10 del brief ("no mezclar refactors masivos con features sin separar commits") es imposible de cumplir retroactivamente sobre lo ya construido. Recomendación: antes de iniciar el Bloque 1, decidir junto con el usuario si se hace un commit inicial de baseline (todo lo auditado en este documento) para que el trabajo de los Bloques 1 en adelante sí pueda separarse en commits atómicos. No lo hice unilateralmente — es una decisión que corresponde al usuario.
2. **Riesgo de contrato de datos** — el estado `pending`/naranja que la UI pública ya sabe dibujar (`slot-visuals.tsx`) no es producido por el motor real. Si el Bloque 8 (Hold) se implementa después del Bloque 10 (flujo público) sin coordinar, se corre el riesgo de que la UI ya "mienta" visualmente mientras tanto, o de tener que retocar `reservas-section.tsx` dos veces.
3. **Riesgo de acoplamiento** — `Calendar` y `TimeSlots` (hoy en `components/sections/reservas/`) están escritos específicamente para el flujo público. El Bloque 7 (calendario administrativo) necesitará vistas día/semana/mes distintas; si no se extraen primitivas genéricas en el Bloque 1, se va a duplicar lógica de calendario en vez de reutilizarla.
4. **Riesgo de alcance** — el brief define 18 bloques obligatorios en orden. Intentar avanzar varios en paralelo sin cerrar cada gate (como pide explícitamente el documento) es el modo más probable de terminar con fases "completas por UI" pero no funcionalmente — exactamente lo que los criterios de aceptación prohíben.

## 10. Orden recomendado a partir de acá

Coincide con el `ORDEN OBLIGATORIO` del brief, con una precisión: antes del Bloque 4 (admin de servicios) conviene resolver del Bloque 1 al menos los componentes `Input`, `Select`, `Textarea`, `Table`, `Badge`, `Confirm dialog` y `Toast` — son prerrequisito directo de cualquier pantalla CRUD, y construir `/admin/servicios` sin ellos garantizaría la duplicación que la regla 10 (componentes) prohíbe.

1. ~~Auditoría~~ (este documento).
2. Design System — tokens formalizados + catálogo de componentes de UI listado en §3.
3. Landing y motion — revisión/elevación de lo existente (ya es sólido; foco en gaps puntuales, no reconstrucción).
4. `/admin/servicios`.
5. `/admin/profesionales`.
6. `/admin/horarios` (incluye UI de `AvailabilityException`).
7. Calendario administrativo (requiere extraer primitivas de calendario del Bloque 1/3).
8. `AppointmentHold` (coordinar con el estado "pendiente" que la UI pública ya anuncia).
9. Extender el motor de disponibilidad para leer holds.
10. Revisar flujo público de reserva contra el hold ya implementado.
11. Notificaciones (WhatsApp real + `NotificationProvider`).
12. CMS (`/admin/contenido`).
13. Seguridad (rate limiting, confirm dialogs, sanitización).
14. Testing (unitario + integración + Playwright E2E).
15. Contenido real del negocio (depende de que el usuario lo entregue).
16. SEO/accesibilidad/performance — pasada final.
17. Deploy.
18. Informe final.

**No se modificó ningún comportamiento del sistema en esta pasada** — este documento es puramente de lectura y análisis, conforme a lo pedido.
