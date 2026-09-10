# Despliegue — runbook

Esta guía prepara el despliegue; **no lo ejecuta**. Ejecutar un deploy real
requiere credenciales de hosting/dominio que este entorno no tiene, y es
una acción que corresponde confirmar explícitamente con quien tenga esas
cuentas.

## 1. Elegir plataforma

Dos caminos razonables, sin que uno sea "el correcto" — depende de lo que
ya tenga el negocio:

- **Vercel** (más simple de arrancar):
  conectar el repo de GitHub, Vercel detecta Next.js automáticamente. No usa
  el `Dockerfile` de este repo — lo ignora. Necesita una base de datos
  Postgres externa (ver §2).
  La subida de imágenes usa Vercel Blob y funciona al conectar un Blob Store
  al proyecto, que provisiona `BLOB_READ_WRITE_TOKEN`.
- **Docker en cualquier host** (VPS, Railway, Fly.io, Render, etc.): usa el
  `Dockerfile` ya incluido (`output: "standalone"` en `next.config.ts`). Las
  imágenes también se guardan en Vercel Blob: el contenedor necesita
  `BLOB_READ_WRITE_TOKEN`, pero no un volumen de uploads.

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
(`admin@swanestetica.dev` / `swan-admin-dev-2026`, ver `prisma/seed.ts`), y
además su `upsert` usa `update: {}`, así que volver a correrlo **no**
resetea esa contraseña.

No hace falta correrlo para tener acceso: `npm run admin:password` crea la
cuenta real directamente (ver §5). Si igual se corrió el seed en producción,
desactivá o borrá el usuario de dev además de crear el propio.

## 3. Variables de entorno de producción

Ver `.env.example` para la lista completa y su propósito. Puntos que
requieren atención especial en producción (no en dev):

| Variable | Nota |
|---|---|
| `DATABASE_URL` | La del Postgres de producción, no la de docker-compose. |
| `AUTH_SECRET` | Generar uno **nuevo**, distinto del de dev. |
| `NEXT_PUBLIC_SITE_URL` | Dominio real con `https://`, sin barra final. Alimenta metadata, canonical, `og:url`, sitemap, robots.txt y el JSON-LD. **Tiene que estar presente durante el `build`, no solo en runtime**: `NEXT_PUBLIC_*` se inlinea en el bundle, así que ponerla después no cambia nada — hay que volver a buildear. Un build de producción sin ella (o apuntando a localhost) **falla a propósito** (`src/lib/site-url.ts`); antes pasaba en silencio y la imagen salía con todo apuntando a `http://localhost:3000`. |
| `NEXT_PUBLIC_GA_MEASUREMENT_ID` | Opcional. ID del flujo web de Google Analytics 4 (`G-...`). Sin un valor válido, no se carga GA4 ni aparece el aviso de consentimiento. Requiere redeploy. |
| `GOOGLE_SITE_VERIFICATION` | Opcional hasta conectar el dominio. Token de la etiqueta HTML de Google Search Console; también acepta la etiqueta `<meta>` completa y extrae el token. Requiere redeploy. |
| `BLOB_READ_WRITE_TOKEN` | Obligatoria para subir o reemplazar imágenes desde el admin. En Vercel se crea al conectar un Blob Store; en Docker/otros hosts se configura manualmente. |
| `RESEND_API_KEY` | Necesaria para que una reserva nueva dispare el aviso por mail. Sin ella (o sin `NOTIFY_EMAIL_FROM`) la reserva queda registrada pero el aviso se guarda en `pending` y nunca sale: el único canal es abrir `/admin`. Se lee **en runtime**, así que agregarla a un contenedor ya corriendo alcanza — el siguiente envío la toma. |
| `NOTIFY_EMAIL_FROM` | Remitente de los avisos. El dominio tiene que estar **verificado en Resend**: con una API key válida y el dominio sin verificar, Resend acepta la request y rechaza el envío, la fila queda en `failed` y `/admin/publicacion` muestra el motivo exacto. |
| `NOTIFY_EMAIL_TO` | Casilla del salón que recibe el aviso. Si falta, hay proveedor configurado pero no hay a quién avisarle, y `/admin/publicacion` lo marca como pendiente. |
| `AUTH_URL` | **Recomendado en producción**: el origen real (`https://tudominio.com`). `auth.config.ts` usa `trustHost: true` (comodidad de dev), lo que hace que el host se derive del header `Host` de cada request. Si el server queda expuesto directo sin un reverse proxy que normalice `Host`, un `Host` forjado puede influir el destino de los redirects post-login (open-redirect / phishing). Fijar `AUTH_URL` ancla el origen y cierra eso. En Vercel el edge normaliza `Host`, así que no aplica. |

## 4. Build y arranque

- **Vercel**: `npm run build` (automático) — `npm install` corre `prisma generate` vía `postinstall`, así que no depende de la detección automática de Prisma de la plataforma.
- **Docker**:
  ```bash
  docker build --build-arg DATABASE_URL="<...>" --build-arg NEXT_PUBLIC_SITE_URL="https://tudominio.com" -t swan-estetica .
  docker run -p 3000:3000 --env-file .env.production swan-estetica
  ```
  **El `DATABASE_URL` del build tiene que apuntar a la base REAL, con los
  datos de producción.** Ya no alcanza con un string de forma válida: desde
  que la landing dejó de ser `force-dynamic`, `/` se **prerenderiza durante el
  build**, o sea que el HTML que van a ver las clientas se arma leyendo esa
  base en ese momento. Si es inalcanzable, el build falla con "Error occurred
  prerendering page /". Si es alcanzable pero está vacía o es la equivocada,
  el build **termina bien** y hornea una landing sin un solo servicio — por eso
  `npm run build` corre después `scripts/check-prerender.mjs`, que corta con
  error si detecta exactamente eso.

  El contenedor en runtime igual necesita su propio `DATABASE_URL` vía
  `--env-file` o variables de entorno del hosting: las revalidaciones y todo
  el flujo de reserva lo usan.

  `NEXT_PUBLIC_SITE_URL` es distinto: **no** alcanza con pasarlo en runtime.
  `.env` está en `.dockerignore`, así que sin este `--build-arg` el build no
  tiene forma de conocer el dominio. Falta ese argumento y el build se
  detiene con un mensaje explícito, en vez de generar una imagen con
  canonical, `og:url` y sitemap apuntando a localhost.

  Para un build de producción local, sin dominio: `ALLOW_LOCALHOST_SITE_URL=true npm run build`.

## 5. Después del primer deploy

**Empezá por `/admin/publicacion`.** Esa pantalla lee el estado real de la
base y las variables de entorno, y lista exactamente qué falta con el link
para completarlo. Es la única vista donde los huecos aparecen: la web
pública oculta los datos sin cargar en vez de mostrarlos a medias, así que
un sitio a medio configurar se ve terminado.

Lo primero, porque sin esto no podés entrar:

```bash
npm run admin:password -- --email=vos@tudominio.com
```

Crea la cuenta si no existe o le cambia la contraseña si ya existe, y la
deja como `admin` activa. Sin `--password` genera una y la imprime una sola
vez (preferible: una contraseña pasada por argumento queda en el historial
del shell y en la lista de procesos). Después se cambia desde
`/admin/cuenta`.

- [ ] Cambiar la contraseña del admin de dev (o reemplazar el usuario).
- [ ] Completar el contenido real desde `/admin/contenido`: WhatsApp,
      Instagram, dirección, horarios, nota legal (hoy son placeholders
      `[Completar: ...]`; el informe final se entregó aparte, no está en el repo).
- [ ] Completar precios reales de servicios y nombres reales de
      profesionales desde `/admin/servicios` y `/admin/profesionales`
      (hoy usan nombres de ejemplo del seed).
- [ ] Confirmar que `NEXT_PUBLIC_SITE_URL` resuelve por HTTPS antes de
      depender del header HSTS (`next.config.ts`) — no tiene efecto sobre
      HTTP plano.
- [ ] Crear la propiedad de dominio en Google Search Console, verificarla por
      DNS y enviar `https://tudominio.com/sitemap.xml`. Como alternativa de
      prefijo de URL, copiar el token de la etiqueta HTML a
      `GOOGLE_SITE_VERIFICATION`, redesplegar y presionar “Verificar”.
- [x] El rate limiting usa PostgreSQL compartido (`RateLimitBucket`) y un
      advisory lock por namespace, por lo que login, disponibilidad, holds y
      reservas conservan el mismo contador entre instancias y cold starts de
      Vercel. Si PostgreSQL falla, queda una protección local temporal como
      degradación; las operaciones que dependen de la base fallarán igualmente.
- [ ] **Reverse proxy que fije/normalice `X-Forwarded-For`.** Todos los
      rate limiters por IP (login en `src/auth.ts`, reservas y holds en
      `src/lib/actions/*`) leen la IP del cliente desde `x-forwarded-for` /
      `x-real-ip` (ver `src/lib/request-ip.ts`). Si el server queda expuesto
      directo a internet sin un proxy que setee ese header con la IP real y
      descarte el que mande el cliente, un atacante puede rotar un
      `X-Forwarded-For` falso por request y saltarse todos los límites (p.ej.
      fuerza bruta ilimitada contra el email de un admin conocido). Al revés,
      sin proxy y sin header, todas las IPs colapsan a `unknown` y comparten
      un solo cubo. En Vercel el edge ya lo setea; en Docker/VPS hace falta
      Nginx/Caddy/Traefik adelante configurado para esto.
- [ ] **Sólo para el camino Docker con más de una réplica**: la landing es
      una ruta prerenderizada con revalidación, y `revalidatePath` invalida
      la caché **de la instancia que atendió el POST**, no la de las demás
      (ver "Multi-Instance Considerations" en la doc de Next). Con varias
      réplicas, la dueña edita el contenido y las otras siguen sirviendo la
      versión anterior hasta que expire el tiempo de revalidación. Además
      `.next/cache` vive dentro del contenedor y se pierde en cada reinicio.
      Si se despliega con réplicas, hace falta una caché compartida
      (`cacheHandler` en `next.config.ts`) o aceptar esa ventana. En Vercel no
      aplica: la caché es de la plataforma.
- [ ] Configurar `RESEND_API_KEY`, `NOTIFY_EMAIL_FROM` y `NOTIFY_EMAIL_TO`, y
      **verificar el dominio del remitente en Resend**. Después hacer una
      reserva de prueba desde la web y confirmar que el mail llega. El
      chequeo de `/admin/publicacion` distingue los tres estados: sin
      configurar, configurado pero fallando (muestra el error que devolvió el
      proveedor) y entregando. Si quedó cola pendiente de antes de
      configurarlo, el botón "Reintentar envío" del Dashboard la vacía.
- [ ] Conectar un **Vercel Blob Store** y comprobar que
      `BLOB_READ_WRITE_TOKEN` esté disponible en producción. Probar una
      subida y un reemplazo desde `/admin/servicios` antes de entregar.
- [ ] La Content-Security-Policy ya se envía en todas las respuestas
      (`next.config.ts`). Sigue con `'unsafe-inline'` en `script-src` y
      `style-src` porque Motion y el bootstrap de Next escriben inline;
      endurecerla pide nonces y render dinámico en toda la app. Si se
      encara, probarla primero en `Content-Security-Policy-Report-Only`.

## 6. Rollback

- **Vercel**: cada deploy queda versionado — "Promote" un deploy anterior
  desde el dashboard revierte el código sin tocar la base de datos.
- **Docker**: volver a desplegar la imagen anterior (por tag/digest).
- **Base de datos**: `prisma migrate deploy` solo aplica migraciones hacia
  adelante. Si una migración necesita revertirse, escribir una migración
  nueva que deshaga el cambio — no hay "undo" automático en Prisma.
