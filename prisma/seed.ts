import 'dotenv/config';

import bcrypt from 'bcryptjs';
import { PrismaPg } from '@prisma/adapter-pg';

import { PrismaClient } from '../src/generated/prisma/client';
import { BCRYPT_COST } from '../src/lib/validation/password';

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const db = new PrismaClient({ adapter });

const DEV_ADMIN_EMAIL = 'admin@swanestetica.dev';
const DEV_ADMIN_PASSWORD = 'swan-admin-dev-2026';

/**
 * Baseline content for local development and demos.
 *
 * NO es un seed de producción: crea un usuario admin con una contraseña
 * conocida y publicada (README + docs/despliegue.md), y datos de ejemplo
 * con nombres placeholder. La guarda de abajo existe porque `prisma migrate
 * reset` dispara este script automáticamente vía el hook `prisma.seed` de
 * package.json — apuntar DATABASE_URL a producción por accidente bastaba
 * para plantar ese admin ahí.
 *
 * Tampoco es seguro re-correrlo sobre una base ya editada: los upsert
 * matchean por slug, así que si renombraste un servicio o una profesional
 * (lo que regenera su slug), esta corrida vuelve a crear la fila
 * placeholder original como duplicado. Ver docs/despliegue.md.
 */
async function main() {
  if (process.env.NODE_ENV === 'production' && process.env.ALLOW_PRODUCTION_SEED !== 'true') {
    throw new Error(
      'Seed bloqueado: NODE_ENV=production. Este seed crea un admin con contraseña conocida. ' +
        'Si de verdad querés correrlo, seteá ALLOW_PRODUCTION_SEED=true y cambiá esa contraseña inmediatamente después.',
    );
  }

  await db.user.upsert({
    where: { email: DEV_ADMIN_EMAIL },
    update: {},
    create: {
      email: DEV_ADMIN_EMAIL,
      passwordHash: await bcrypt.hash(DEV_ADMIN_PASSWORD, BCRYPT_COST),
      name: 'Admin Swan (dev)',
      role: 'admin',
    },
  });

  const facial = await db.professional.upsert({
    where: { slug: 'profesional-1' },
    update: {},
    create: {
      slug: 'profesional-1',
      name: '[Nombre profesional 1]',
      specialty: 'Tratamientos faciales y corporales',
      bio: 'Atención personalizada enfocada en resultados progresivos y bienestar de la piel.',
      displayOrder: 1,
    },
  });

  const unas = await db.professional.upsert({
    where: { slug: 'profesional-2' },
    update: {},
    create: {
      slug: 'profesional-2',
      name: '[Nombre profesional 2]',
      specialty: 'Uñas y pestañas',
      bio: 'Técnica detallista con foco en la durabilidad y el cuidado de la uña y pestaña natural.',
      displayOrder: 2,
    },
  });

  const pilates = await db.professional.upsert({
    where: { slug: 'profesional-3' },
    update: {},
    create: {
      slug: 'profesional-3',
      name: '[Nombre instructora Pilates]',
      specialty: 'Pilates',
      bio: 'Clases adaptadas a distintos niveles, con seguimiento postural individual.',
      displayOrder: 3,
    },
  });

  const depilacion = await db.professional.upsert({
    where: { slug: 'profesional-4' },
    update: {},
    create: {
      slug: 'profesional-4',
      name: '[Nombre profesional depilación]',
      specialty: 'Depilación',
      bio: 'Sesiones de depilación con atención a la preparación y los cuidados de cada turno.',
      displayOrder: 4,
    },
  });

  const services = [
    {
      slug: 'tratamientos-faciales',
      name: 'Tratamientos faciales',
      category: 'Rostro',
      shortDescription:
        'Opciones de limpieza e hidratación para acompañar las necesidades de cada tipo de piel.',
      fullDescription:
        'Una propuesta de cuidado cosmético para limpiar e hidratar el rostro. Antes del turno, consultanos qué protocolo está disponible y contanos si tu piel es sensible o está bajo tratamiento dermatológico.',
      benefits: [
        'Limpieza y preparación de la piel',
        'Hidratación cosmética',
        'Protocolo a confirmar según tu piel',
      ],
      durationMinutes: 60,
      price: 45000,
      priceVisible: true,
      displayOrder: 1,
      featured: true,
      professionalIds: [facial.id],
    },
    {
      slug: 'tratamientos-corporales',
      name: 'Tratamientos corporales',
      category: 'Cuerpo',
      shortDescription:
        'Sesiones de cuidado corporal orientadas al bienestar y la relajación, según tu objetivo.',
      fullDescription:
        'Las propuestas corporales pueden variar en técnica, zona y cantidad de sesiones. Antes de reservar, consultanos qué opción está disponible y qué cuidados requiere.',
      benefits: [
        'Atención individual',
        'Zona y objetivo a confirmar',
        'Duración orientativa clara',
      ],
      durationMinutes: 75,
      price: 50000,
      priceVisible: true,
      displayOrder: 2,
      professionalIds: [facial.id],
    },
    {
      slug: 'pilates',
      name: 'Pilates',
      category: 'Movimiento',
      shortDescription:
        'Clases grupales con cupos reducidos para trabajar fuerza, movilidad, postura y control corporal.',
      fullDescription:
        'Una práctica guiada que integra respiración, control y movimiento. Las clases proponen ejercicios de fuerza, flexibilidad y equilibrio con progresiones para distintos niveles.',
      benefits: ['Grupos reducidos', 'Progresión según nivel', 'Foco en postura y control'],
      durationMinutes: 50,
      price: 15000,
      priceVisible: true,
      mode: 'group' as const,
      capacity: 8,
      displayOrder: 3,
      professionalIds: [pilates.id],
    },
    {
      slug: 'unas',
      name: 'Uñas',
      category: 'Manos y pies',
      shortDescription:
        'Manicuría, esmaltado semipermanente, esculpidas y cuidado estético de manos y pies.',
      fullDescription:
        'Elegí el servicio según el resultado que buscás: manicuría, pedicuría, esmaltado semipermanente o esculpidas. Antes del turno podés consultar por diseño, retiro previo y mantenimiento.',
      benefits: ['Manicuría y pedicuría', 'Semipermanente y esculpidas', 'Diseño a elección'],
      durationMinutes: 90,
      price: 28000,
      priceVisible: true,
      displayOrder: 4,
      professionalIds: [unas.id],
    },
    {
      slug: 'pestanas',
      name: 'Pestañas',
      category: 'Lifting y extensiones',
      shortDescription:
        'Lifting o extensiones para definir curvatura, largo o volumen según el efecto que buscás.',
      fullDescription:
        'El lifting realza la curvatura de la pestaña natural; las extensiones agregan largo y densidad. Antes de reservar, indicanos qué técnica buscás y si tenés sensibilidad, irritación o antecedentes de reacción en la zona de los ojos.',
      benefits: [
        'Lifting de pestañas',
        'Extensiones según el efecto buscado',
        'Mantenimiento según la técnica',
      ],
      durationMinutes: 120,
      price: 35000,
      priceVisible: true,
      displayOrder: 5,
      professionalIds: [unas.id],
    },
    {
      slug: 'depilacion-definitiva',
      name: 'Depilación definitiva',
      category: 'Depilación',
      shortDescription:
        'Sesiones programadas para reducir de forma progresiva el crecimiento del vello.',
      fullDescription:
        'Tratamiento por sesiones orientado a reducir el crecimiento del vello. Antes del primer turno, consultanos por las zonas disponibles, la tecnología utilizada, la preparación previa y las posibles contraindicaciones.',
      benefits: ['Tratamiento por sesiones', 'Zonas a elección', 'Indicaciones antes del turno'],
      durationMinutes: 50,
      price: 20000,
      priceVisible: true,
      displayOrder: 6,
      professionalIds: [depilacion.id],
    },
  ];

  for (const { professionalIds, ...service } of services) {
    const created = await db.service.upsert({
      where: { slug: service.slug },
      update: {},
      create: service,
    });

    for (const professionalId of professionalIds) {
      await db.professionalService.upsert({
        where: { professionalId_serviceId: { professionalId, serviceId: created.id } },
        update: {},
        create: { professionalId, serviceId: created.id },
      });
    }
  }

  // Datos de muestra exclusivamente locales para probar el presupuesto. En
  // producción los adicionales se crean desde /admin/adicionales.
  const demoAddOn = await db.addOn.upsert({
    where: { slug: 'ritual-de-hidratacion' },
    update: {},
    create: {
      slug: 'ritual-de-hidratacion',
      name: 'Ritual de hidratación',
      description: 'Complemento demostrativo para el flujo de presupuesto.',
      price: 4500,
      // Un adicional sin minutos es justo el caso que el campo existe para
      // evitar: el turno se agenda con la duración del servicio pelado y la
      // profesional queda "libre" mientras sigue atendiendo. El de muestra
      // los suma, así el presupuesto que se ve en la demo es el real.
      durationMinutes: 20,
    },
  });
  const facialService = await db.service.findUnique({ where: { slug: 'tratamientos-faciales' } });
  if (facialService) {
    await db.serviceAddOn.upsert({
      where: { serviceId_addOnId: { serviceId: facialService.id, addOnId: demoAddOn.id } },
      update: {},
      create: { serviceId: facialService.id, addOnId: demoAddOn.id },
    });
  }

  // Horario general del negocio: lunes a sábado 9–20, domingo cerrado.
  for (let weekday = 1; weekday <= 6; weekday += 1) {
    await db.businessHours.upsert({
      where: { weekday },
      update: {},
      create: { weekday, opensAt: '09:00', closesAt: '20:00' },
    });
  }

  // Disponibilidad por profesional — DEBE cubrir los mismos días que
  // BusinessHours arriba. Cuando esto iba de lunes a viernes contra un
  // horario de negocio de lunes a sábado, cada sábado se renderizaba como
  // día reservable (getClosedWeekdays solo mira BusinessHours), el visitante
  // lo clickeaba y no había ni un horario: callejón sin salida en todas las
  // fechas de sábado. Peor todavía, el JSON-LD publicaba "abierto sábados"
  // a los buscadores. Si el salón realmente no abre sábados, hay que sacar
  // el día de AMBOS bucles, no de uno solo.
  for (const professional of [facial, unas, pilates, depilacion]) {
    for (let weekday = 1; weekday <= 6; weekday += 1) {
      await db.professionalAvailability.upsert({
        where: {
          // No hay unique compuesto declarado en el modelo, así que la
          // idempotencia se logra con un id sintético determinístico: el
          // upsert matchea por ese id en la segunda corrida.
          id: `${professional.id}-${weekday}`,
        },
        update: {},
        create: {
          id: `${professional.id}-${weekday}`,
          professionalId: professional.id,
          weekday,
          startsAt: '09:00',
          endsAt: '20:00',
        },
      });
    }
  }

  console.log('Seed completado.');
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await db.$disconnect();
  });
