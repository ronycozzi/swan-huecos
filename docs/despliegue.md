# Despliegue — runbook

Esta guía prepara el despliegue; **no lo ejecuta**. Ejecutar un deploy real
requiere credenciales de hosting/dominio que este entorno no tiene, y es
una acción que corresponde confirmar explícitamente con quien tenga esas
cuentas.

## 1. Elegir plataforma

Dos caminos razonables, sin que uno sea "el correcto" — depende de lo que
ya tenga el negocio:

- **Vercel** (más simple): conectar el repo de GitHub, Vercel detecta
  Next.js automáticamente. No usa el `Dockerfile` de este repo — lo ignora.
  Necesita una base de datos Postgres externa (ver §2).
- **Docker en cualquier host** (VPS, Railway, Fly.io, Render, etc.): usa el
  `Dockerfile` ya incluido (`output: "standalone"` en `next.config.ts`).

## 2. Base de datos

`docker-compose.yml` es solo para desarrollo local. En producción hace
falta un Postgres real y accesible desde el hosting elegido — por ejemplo
Neon, Supabase, Railway Postgres, o un RDS/instancia gestionada. Una vez
creado:

```bash
DATABASE_URL="<connection string de producción>" npx prisma migrate deploy
```

`migrate deploy` (no `migrate dev`) — aplica las migraciones existentes sin
generar ninguna nueva ni pedir confirmación interactiva.

Correr el seed (`npm run db:seed`) es **opcional** en producción: crea un
usuario admin de desarrollo con contraseña conocida
(`admin@swanestetica.dev` / `swan-admin-dev-2026`, ver `prisma/seed.ts`).
Si se corre en producción, cambiar esa contraseña de inmediato desde la
base o crear un usuario admin real y desactivar/borrar el de dev.

## 3. Variables de entorno de producción

Ver `.env.example` para la lista completa y su propósito. Puntos que
requieren atención especial en producción (no en dev):

| Variable | Nota |
|---|---|
| `DATABASE_URL` | La del Postgres de producción, no la de docker-compose. |
| `AUTH_SECRET` | Generar uno **nuevo**, distinto del de dev. |
| `NEXT_PUBLIC_SITE_URL` | Dominio real con `https://`, sin barra final. Alimenta metadata, sitemap, robots.txt y el JSON-LD. |

## 4. Build y arranque

- **Vercel**: `npm run build` (automático) — no requiere pasos extra.
- **Docker**:
  ```bash
  docker build --build-arg DATABASE_URL="<...>" -t swan-estetica .
  docker run -p 3000:3000 --env-file .env.production swan-estetica
  ```
  El `DATABASE_URL` de build-arg solo es necesario porque `prisma generate`
  corre durante el build; el contenedor en runtime igual necesita su propio
  `DATABASE_URL` vía `--env-file` o variables de entorno del hosting.

## 5. Después del primer deploy

- [ ] Cambiar la contraseña del admin de dev (o reemplazar el usuario).
- [ ] Completar el contenido real desde `/admin/contenido`: WhatsApp,
      Instagram, dirección, horarios, nota legal (hoy son placeholders
      `[Completar: ...]` — ver Bloque 15 del informe final).
- [ ] Completar precios reales de servicios y nombres reales de
      profesionales desde `/admin/servicios` y `/admin/profesionales`
      (hoy usan nombres de ejemplo del seed).
- [ ] Confirmar que `NEXT_PUBLIC_SITE_URL` resuelve por HTTPS antes de
      depender del header HSTS (`next.config.ts`) — no tiene efecto sobre
      HTTP plano.
- [ ] Si el hosting corre más de una instancia del proceso Next.js
      (autoscaling, múltiples réplicas): el rate limiting actual
      (`src/lib/rate-limit.ts`) es en memoria, por instancia — cada réplica
      lleva su propio conteo. Sigue siendo una mitigación real, pero no un
      límite global exacto. Migrar a un store compartido (Redis) si el
      tráfico lo justifica.
- [ ] Considerar una Content-Security-Policy real en modo *report-only*
      antes de aplicarla — ver el comentario en `next.config.ts` sobre por
      qué se dejó pendiente.

## 6. Rollback

- **Vercel**: cada deploy queda versionado — "Promote" un deploy anterior
  desde el dashboard revierte el código sin tocar la base de datos.
- **Docker**: volver a desplegar la imagen anterior (por tag/digest).
- **Base de datos**: `prisma migrate deploy` solo aplica migraciones hacia
  adelante. Si una migración necesita revertirse, escribir una migración
  nueva que deshaga el cambio — no hay "undo" automático en Prisma.
