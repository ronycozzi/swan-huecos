import 'dotenv/config';

import { PrismaPg } from '@prisma/adapter-pg';

import { PrismaClient } from '../src/generated/prisma/client';
import { isPlaceholder } from '../src/lib/is-placeholder';

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const db = new PrismaClient({ adapter });

/**
 * Termina de configurar la base sembrada para que el sitio tenga algo que
 * mostrar.
 *
 * `prisma/seed.ts` entrega el equipo con nombres placeholder a propósito: así
 * es como llega una instalación recién entregada, y `/admin/publicacion` los
 * lista como pendientes. Pero el catálogo descarta —también a propósito— todo
 * servicio cuyo equipo sea placeholder, porque publicar esa tarjeta dejaría a
 * la visitante eligiendo fechas que nunca van a tener turno.
 *
 * El resultado es que sobre una base recién sembrada el sitio público no
 * publica NADA: ni equipo, ni servicios, ni reserva. Correcto para el
 * producto, inútil para las pruebas de punta a punta, que se quedaban sin la
 * mitad de la pantalla y fallaban en veintipico de casos sin que hubiera nada
 * roto.
 *
 * Este script le pone nombre al equipo de ejemplo. Sólo toca las filas que
 * siguen siendo placeholder, así que correrlo sobre una base ya cargada no
 * pisa datos reales.
 */
const NOMBRES_DE_PRUEBA: Record<string, string> = {
  'profesional-1': 'Clara Bianchi',
  'profesional-2': 'Josefina Ruiz',
  'profesional-3': 'Laura Medina',
  'profesional-4': 'María Ferrán',
};

async function main() {
  if (process.env.NODE_ENV === 'production' && process.env.ALLOW_PRODUCTION_SEED !== 'true') {
    throw new Error(
      'Seed de pruebas bloqueado: NODE_ENV=production. Este script reemplaza nombres del equipo.',
    );
  }

  let cambiados = 0;
  for (const [slug, nombre] of Object.entries(NOMBRES_DE_PRUEBA)) {
    const actual = await db.professional.findUnique({ where: { slug }, select: { name: true } });
    if (!actual) continue;
    if (!isPlaceholder(actual.name)) continue;

    await db.professional.update({ where: { slug }, data: { name: nombre } });
    cambiados += 1;
  }

  console.log(
    cambiados > 0
      ? `Seed de pruebas: ${cambiados} profesional(es) con nombre de ejemplo.`
      : 'Seed de pruebas: el equipo ya tenía nombres reales, no se tocó nada.',
  );
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await db.$disconnect();
  });
