# Swan Estética

Sitio de reservas para un centro de estética: landing pública con reservas
en tiempo real y un panel administrativo completo (servicios,
profesionales, horarios, calendario, contenido). Next.js 16 (App Router) +
Prisma/Postgres + Auth.js.

## Empezar en local

```bash
docker compose up -d          # Postgres local
cp .env.example .env          # completar AUTH_SECRET
npx prisma migrate deploy     # crea las tablas
npm run db:seed               # datos de ejemplo + usuario admin de dev
npm run dev
```

Admin de dev: `admin@swanestetica.dev` / `swan-admin-dev-2026` (ver
`prisma/seed.ts`) — cambiar antes de producción.

## Scripts

| Comando | Qué hace |
|---|---|
| `npm run dev` | Servidor de desarrollo (Turbopack). |
| `npm run build` | Build de producción. |
| `npm run lint` | ESLint. |
| `npm test` | Suite de tests (vitest) — algunos son de integración contra la base de dev, ver `src/lib/test-support/fixtures.ts`. |
| `npm run db:seed` | Carga datos de ejemplo (`prisma/seed.ts`). |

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
