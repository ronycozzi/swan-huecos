# Swan Estética

Sitio de reservas para un centro de estética: landing pública con reservas
en tiempo real y un panel administrativo completo (servicios,
profesionales, horarios, calendario, contenido). Next.js 16 (App Router) +
Prisma/Postgres + Auth.js.

**Huecos**, la sección para volver a vender los turnos cancelados, se prueba con
`npm install && npm run demo`. Problema, decisiones, dónde se demuestra cada punto y uso de IA:
[`docs/huecos.md`](docs/huecos.md). Cómo se usa: [`MANUAL.md`](MANUAL.md).

## Empezar en local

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
