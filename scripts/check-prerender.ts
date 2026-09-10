import 'dotenv/config';

import { existsSync, readFileSync } from 'node:fs';

import { db } from '../src/lib/db';
import { isPlaceholder } from '../src/lib/is-placeholder';

/**
 * Verifica que el build no haya horneado una landing vacía.
 *
 * Desde que `/` dejó de ser `force-dynamic` y pasa a prerenderizarse, el HTML
 * se genera UNA vez, durante el build, contra la base a la que apunte
 * `DATABASE_URL` en ese momento. Si esa base es alcanzable pero está vacía o
 * es la equivocada, el build TERMINA BIEN y hornea una página sin un solo
 * servicio: `getActiveServices()` devuelve `[]` sin tirar, y `getSiteContent()`
 * se come su propio error y cae a los textos por defecto. Ese HTML queda
 * servido hasta que algo lo invalide.
 *
 * Con `force-dynamic` ese modo de falla era imposible, así que al sacarlo hay
 * que reemplazarlo por una comprobación explícita. Falla ruidosa y temprana,
 * en la misma línea que `src/lib/site-url.ts` cuando falta el dominio real.
 *
 * Ahora la comprobación mira también la base, porque una landing vacía tiene
 * dos causas muy distintas y sólo una es un problema. El seed entrega el
 * equipo con nombres placeholder —`[Nombre profesional 1]` y compañía—, y
 * `getActiveServices()` descarta a propósito todo servicio cuyo equipo sea
 * placeholder: publicar esa tarjeta dejaría a la visitante eligiendo fechas
 * que nunca van a tener turno. Con lo cual una instalación recién sembrada
 * hornea, correctamente, una landing sin servicios. Eso es un pendiente de
 * carga, no un build roto, y hacerlo fallar dejaba la verificación en rojo
 * para siempre. Una base vacía, una base equivocada o un equipo con nombres
 * reales y aun así ningún servicio publicable siguen siendo errores duros.
 */
const HTML = '.next/server/app/index.html';

/** El bloque que la landing muestra cuando no hay NADA reservable. */
const SIN_SERVICIOS = 'no hay servicios disponibles para reservar online';

function faltaElHtml() {
  console.error(
    `\n[check-prerender] No se encontró ${HTML}.\n` +
      'La landing debería prerenderizarse durante el build. Si el build salió bien\n' +
      'y este archivo no está, revisá que `src/app/page.tsx` no haya vuelto a ser\n' +
      'dinámica (un `cookies()`, `headers()` o `searchParams` en el árbol público\n' +
      'la vuelve dinámica sin avisar).\n',
  );
}

async function diagnosticarLandingVacia() {
  const [serviciosActivos, profesionales] = await Promise.all([
    db.service.count({ where: { active: true } }),
    db.professional.findMany({ where: { active: true }, select: { name: true } }),
  ]);
  const conNombreReal = profesionales.filter((p) => !isPlaceholder(p.name)).length;

  if (serviciosActivos === 0 || profesionales.length === 0) {
    console.error(
      '\n[check-prerender] El build horneó una landing SIN SERVICIOS.\n\n' +
        'La página quedó con el cartel "Por ahora no hay servicios disponibles para\n' +
        'reservar online", y así se va a servir hasta que algo la invalide.\n\n' +
        `La base a la que apuntó el build tiene ${serviciosActivos} servicio(s) activo(s) ` +
        `y ${profesionales.length} profesional(es) activa(s), así que casi seguro es una de estas:\n` +
        '  · DATABASE_URL apunta a una base vacía o a la equivocada durante el build\n' +
        '  · faltó correr `npx prisma migrate deploy` y `npm run db:seed`\n',
    );
    return 1;
  }

  if (conNombreReal === 0) {
    console.warn(
      '\n[check-prerender] Aviso: la landing horneada no publica ningún servicio\n' +
        'porque el equipo todavía tiene nombres de ejemplo.\n\n' +
        `Hay ${serviciosActivos} servicio(s) activo(s) y ${profesionales.length} ` +
        'profesional(es), pero ninguna con nombre real. Un servicio cuyo equipo es\n' +
        'placeholder no se publica a propósito: la visitante elegiría fechas que\n' +
        'nunca van a tener turno.\n\n' +
        'Es el estado normal de una instalación recién sembrada. Cargá el equipo en\n' +
        '/admin/equipo y volvé a buildear antes de entregar.\n',
    );
    return 0;
  }

  console.error(
    '\n[check-prerender] El build horneó una landing SIN SERVICIOS.\n\n' +
      `La base tiene ${serviciosActivos} servicio(s) activo(s) y ${conNombreReal} ` +
      'profesional(es) con nombre real, así que no es un problema de carga inicial.\n' +
      'Revisá que los servicios tengan al menos una profesional activa asignada:\n' +
      'sin eso no se publican, y /admin/servicios lo indica por servicio.\n',
  );
  return 1;
}

async function main() {
  if (!existsSync(HTML)) {
    faltaElHtml();
    return 1;
  }

  const html = readFileSync(HTML, 'utf8');

  if (html.includes(SIN_SERVICIOS)) {
    return await diagnosticarLandingVacia();
  }

  const marcadores = (html.match(/\[Completar/g) ?? []).length;
  if (marcadores > 0) {
    // Aviso, no error: una instalación recién entregada TIENE placeholders, y son
    // exactamente los que /admin/publicacion lista como pendientes.
    console.warn(
      `\n[check-prerender] Aviso: la landing horneada tiene ${marcadores} marcador(es) ` +
        '"[Completar: ...]" sin llenar.\n' +
        'No se publican (la web los oculta), pero revisá /admin/publicacion antes de entregar.\n',
    );
  }

  console.log('[check-prerender] La landing prerenderizada tiene contenido real.');
  return 0;
}

main()
  .then(async (code) => {
    await db.$disconnect();
    process.exit(code);
  })
  .catch(async (error) => {
    console.error('[check-prerender] No se pudo verificar la landing:', error);
    await db.$disconnect();
    process.exit(1);
  });
