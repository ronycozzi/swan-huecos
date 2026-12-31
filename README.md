# Huecos

Parte del panel de Swan Estética que ayuda a volver a vender los turnos que se
cancelan. El uso está explicado en [`MANUAL.md`](MANUAL.md).

## Arrancar

Con Node 22 o más nuevo y Docker abierto:

```bash
npm install && npm run demo
```

Crea un `.env` con claves al azar si no hay, levanta Postgres, crea las tablas,
carga una agenda inventada y abre el panel en <http://localhost:3100/admin/huecos>.
Se entra con `admin@swanestetica.dev` / `swan-admin-dev-2026`.

## El problema

Cuando alguien cancela, la dueña se entera por WhatsApp, y para llenar ese lugar
tiene que acordarse de quién le había pedido un turno, si ese servicio entra en
el tiempo que quedó y si la persona puede a esa hora. Muchas veces el lugar
queda vacío.

## Qué se hizo

- **Huecos:** los turnos cancelados de los próximos 30 días que siguen libres,
  dibujados sobre el día de cada profesional, con quién de la espera entra ahí.
- **Dar el turno** en un paso: crea el turno, lo une al cancelado y saca a la
  persona de la espera.
- **Lista de espera** con búsqueda por nombre.
- **Reservas:** filtros por estado y día, y páginas.
- **Panel principal:** aviso de cuántos lugares quedaron libres.

**Lo que ya existía.** El sitio público, el inicio de sesión, los servicios, las
profesionales, los horarios, el calendario, el motor que decide si un horario
está libre y los componentes visuales son del proyecto Swan Estética, anteriores
a este trabajo. Lo nuevo empieza en el commit «modelo de lista de espera y
vínculo de turno recuperado».

## Dónde se ve cada punto

| Punto del núcleo | Dónde se demuestra |
|---|---|
| 1. TypeScript estricto, sin `any` | `tsconfig.json` (`strict`), `npm run typecheck`, `npm run lint` |
| 2. Misma validación en formulario y API | `src/lib/gaps/schema.ts`, usado en `waitlist-form.tsx` y en `http.ts`. Prueba «rechaza datos inválidos con el mismo mensaje que muestra el formulario» en `api.test.ts` |
| 3. Cambio adelantado que se deshace | `assign` en `gaps-board.tsx`. Para provocarlo: abrir `/admin/huecos?fallar=1` y dar un turno. Prueba «si el servidor falla…» en `tests/huecos.spec.ts` |
| 4. Filtros y página en la URL | `use-url-state.ts`. Prueba «los filtros y la página quedan en el link…» |
| 5. Se descartan respuestas viejas | `use-request.ts`, usado por el buscador de la espera. Prueba «si las respuestas llegan en desorden…» en `use-request.test.ts` |
| 6. Carga, error y vacío | `gaps-board.tsx` y `waitlist-panel.tsx`. Prueba «cuando no hay resultados o falla la carga…» |
| 7. Sólo con teclado | Prueba «sólo con teclado…», que llega a cada control con Tab y comprueba que el foco se vea |
| 8. Punta a punta y un comando | `tests/huecos.spec.ts` y `npm run demo` |

`?fallar=1` no hace nada en producción: el servidor ignora ese pedido.

## Pruebas

```bash
npm test                                                   # unidad e integración, usa la base local
npx playwright install chromium                            # una sola vez
npx playwright test tests/huecos.spec.ts --project=chromium
```

Playwright levanta su propio servidor: antes hay que cerrar `npm run demo`.

## Decisiones

- **Un hueco no se guarda, se calcula.** Es un turno cancelado cuyo horario sigue
  libre según el mismo motor que autoriza las reservas. Si alguien reserva ese
  horario desde la web, el hueco desaparece solo.
- **Dar el turno es una transacción `Serializable`** que vuelve a revisar todo.
  Además `recoveredFromId` es único en la base. Con dos pedidos a la vez gana uno.
- **No hace falta que sea el mismo servicio.** Alcanza con que esa profesional lo
  haga y con que entre en el tiempo libre.
- **El cambio adelantado se anota aparte** y no sobre la lista que mandó el
  servidor. Deshacerlo es borrar la anotación.
- **Rutas HTTP y no Server Actions**, que es lo que usa el resto del panel: acá
  hay que cortar búsquedas viejas y poder probar la API sola. Corren en Node.js
  dentro de Next.
- **Los datos de la persona no se copian** en la lista de espera, así el borrado
  a pedido que ya tenía el sistema también los alcanza.

## Para más adelante

WhatsApp automático (hoy abre el chat con el mensaje escrito), que la clienta
acepte el lugar sola, señas, clases grupales con varios cupos, varias sucursales
y reportes de plata recuperada.

## Uso de IA

- **Herramienta:** Claude (Anthropic).
- **Para qué:** escribió la mayor parte del código, las pruebas y estos
  documentos, a partir de la idea, las decisiones de alcance y las correcciones
  de Rony. Los commits hechos con su ayuda la nombran como coautora.
- **Algo que propuso y se corrigió:** la primera versión era una aplicación
  aparte, con un diseño genérico y sin relación con nada. Rony la rechazó y pidió
  hacerla con la estética de Swan y adentro de su CRM. Eso cambió también lo
  técnico: en vez de una base propia, usa la agenda real y el motor de horarios
  que ya existía.
- **Un error en su código:** la lista de quién puede venir comparaba los otros
  turnos de la persona con el hueco entero, y `assignGap` con lo que dura su
  servicio. Escondía a gente que sí podía. Lo encontró la misma IA al revisar el
  código antes de entregar, y quedó la prueba «ofrece a quien tiene otro turno
  después de que termina su servicio».

---

# El proyecto base: Swan Estética

Sitio de reservas para un centro de estética: landing pública con reservas
en tiempo real y un panel administrativo completo (servicios,
profesionales, horarios, calendario, contenido). Next.js 16 (App Router) +
Prisma/Postgres + Auth.js.

## Empezar en local, paso a paso

Prepará la configuración **antes** de iniciar Postgres. Desde la raíz del
proyecto, creá `.env` sólo si todavía no existe (no sobrescribas uno existente):

```bash
if [ ! -e .env ]; then
  cp .env.example .env
fi
```

Antes de continuar, completá en `.env`:

- `SWAN_POSTGRES_PASSWORD`: contraseña local privada, obligatoria para Compose.
- `DATABASE_URL`: debe usar esa misma contraseña, el usuario `swan`, la base
  `swan_estetica` y el puerto local `5435` (o el elegido en `SWAN_POSTGRES_PORT`).
  Codificá los caracteres reservados de la contraseña cuando forme parte de la URL.
- `AUTH_SECRET`: secreto privado de autenticación.

No compartas ni subas `.env` a Git. Con un volumen Postgres existente, cambiar
estas variables **no rota** su contraseña: conservá las credenciales actuales
o seguí un procedimiento de rotación verificado; no borres el volumen para resolverlo.

Con la configuración completa, para una base local nueva:

```bash
docker compose up -d          # Postgres local (puerto 5435 por defecto)
npx prisma migrate deploy     # crea las tablas
npm run db:seed               # datos de ejemplo + usuario admin de dev
npm run dev
```

Admin de dev: `admin@swanestetica.dev` / `swan-admin-dev-2026` (ver
`prisma/seed.ts`). Esta contraseña es pública: **no la lleves a producción.**
Para una cuenta real, en cualquier entorno:

```bash
npm run admin:password -- --email=vos@tudominio.com
```

Crea la cuenta o le cambia la contraseña, y la deja como `admin` activa. Sin
`--password` genera una y la imprime una sola vez. Después se cambia desde
`/admin/cuenta`.

Antes de publicar, mirá **`/admin/publicacion`**: lista lo que todavía falta
(datos de contacto, textos propios, dominio, avisos) leyendo el estado real,
con el link para completar cada cosa.

## Scripts

| Comando | Qué hace |
|---|---|
| `npm run dev` | Servidor de desarrollo (Turbopack). |
| `npm run build` | Build de producción. |
| `npm run lint` | ESLint. |
| `npm test` | Suite de tests (vitest) — algunos son de integración contra la base de dev, ver `src/lib/test-support/fixtures.ts`. |
| `npm run demo` | Deja todo andando con datos inventados: base, tablas, agenda y servidor. |
| `npm run db:seed` | Carga datos de ejemplo (`prisma/seed.ts`). |
| `npm run admin:password -- --email=…` | Crea una cuenta admin o le cambia la contraseña (`scripts/set-admin-password.ts`). Es el único camino de acceso en un entorno nuevo, y el de recuperación si nadie puede entrar. |

## Estructura

- `src/app/` — rutas (App Router): landing en `/`, panel en `/admin/*`.
- `src/components/sections/` — secciones de la landing pública.
- `src/components/admin/` — componentes del panel.
- `src/lib/actions/` — Server Actions (públicas y de admin).
- `src/lib/queries/` — lecturas de datos.
- `src/lib/availability/` — motor de disponibilidad (turnos, horarios, excepciones, holds).
- `prisma/schema.prisma` — modelo de datos.

## Documentación

- [`docs/despliegue.md`](docs/despliegue.md) — runbook de despliegue (Vercel o Docker), variables de entorno de producción, checklist post-deploy.
- [`AGENTS.md`](AGENTS.md) — nota sobre esta versión de Next.js para agentes de código.

## Estado

Ver el informe final del proyecto (entregado aparte) para el detalle de
qué está implementado y verificado, y qué queda pendiente de datos reales
del negocio (contenido de contacto, precios, nombres de profesionales) o
de credenciales externas (WhatsApp Business API, hosting).
