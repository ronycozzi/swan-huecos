import 'dotenv/config';

import bcrypt from 'bcryptjs';
import { PrismaPg } from '@prisma/adapter-pg';

import { PrismaClient } from '../src/generated/prisma/client';

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const db = new PrismaClient({ adapter });

const DEV_ADMIN_EMAIL = 'admin@swanestetica.dev';
const DEV_ADMIN_PASSWORD = 'swan-admin-dev-2026';

/** Baseline content for local development and demos. */
async function main() {
  await db.user.upsert({
    where: { email: DEV_ADMIN_EMAIL },
    update: {},
    create: {
      email: DEV_ADMIN_EMAIL,
      passwordHash: await bcrypt.hash(DEV_ADMIN_PASSWORD, 12),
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

  const services = [
    {
      slug: 'tratamientos-faciales',
      name: 'Tratamientos faciales',
      category: 'Rostro',
      shortDescription: 'Limpieza, hidratación y tratamientos específicos para cada tipo de piel.',
      fullDescription:
        'Protocolos faciales adaptados a las necesidades de tu piel, pensados para sostenerse en el tiempo con un plan de cuidado progresivo.',
      benefits: ['Diagnóstico de piel previo', 'Productos profesionales', 'Plan de seguimiento'],
      durationMinutes: 60,
      displayOrder: 1,
      featured: true,
      professionalIds: [facial.id],
    },
    {
      slug: 'tratamientos-corporales',
      name: 'Tratamientos corporales',
      category: 'Cuerpo',
      shortDescription: 'Protocolos corporales enfocados en bienestar, tonicidad y relajación.',
      fullDescription:
        'Sesiones corporales que combinan técnica manual y equipamiento profesional, adaptadas a tu objetivo y disponibilidad.',
      benefits: ['Evaluación inicial', 'Planes por sesión o por proceso', 'Ambiente privado'],
      durationMinutes: 75,
      displayOrder: 2,
      professionalIds: [facial.id],
    },
    {
      slug: 'pilates',
      name: 'Pilates',
      category: 'Movimiento',
      shortDescription: 'Clases grupales con cupo limitado y seguimiento postural.',
      fullDescription:
        'Clases de pilates en grupos reducidos, con progresión adaptada a cada nivel y atención a la técnica individual dentro del grupo.',
      benefits: ['Grupos reducidos', 'Todos los niveles', 'Seguimiento postural'],
      durationMinutes: 50,
      mode: 'group' as const,
      capacity: 8,
      displayOrder: 3,
      professionalIds: [pilates.id],
    },
    {
      slug: 'unas',
      name: 'Uñas',
      category: 'Manos y pies',
      shortDescription: 'Esmaltado semipermanente, esculpidas y cuidado de manos y pies.',
      fullDescription:
        'Servicios de manicura y pedicura con foco en la durabilidad del trabajo y el cuidado de la uña natural.',
      benefits: ['Materiales profesionales', 'Diseño a medida', 'Cuidado de cutículas'],
      durationMinutes: 90,
      displayOrder: 4,
      professionalIds: [unas.id],
    },
    {
      slug: 'pestanas',
      name: 'Pestañas',
      category: 'Mirada',
      shortDescription: 'Extensiones y lifting adaptados a la forma natural de tu mirada.',
      fullDescription:
        'Técnicas de extensión y lifting de pestañas aplicadas según la densidad y forma natural de cada clienta.',
      benefits: [
        'Técnica pelo a pelo o volumen',
        'Evaluación de la pestaña natural',
        'Retoque programable',
      ],
      durationMinutes: 120,
      displayOrder: 5,
      professionalIds: [unas.id],
    },
    {
      slug: 'bienestar',
      name: 'Bienestar',
      category: 'Bienestar',
      shortDescription: 'Espacio flexible para nuevos servicios de bienestar que sumemos.',
      fullDescription:
        'Categoría abierta para incorporar nuevas propuestas de bienestar a medida que se sumen al espacio.',
      benefits: ['Agenda flexible', 'Cualquier profesional disponible'],
      durationMinutes: 50,
      displayOrder: 6,
      professionalIds: [] as string[],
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

  // Horario general del negocio: lunes a sábado 9–20, domingo cerrado.
  for (let weekday = 1; weekday <= 6; weekday += 1) {
    await db.businessHours.upsert({
      where: { weekday },
      update: {},
      create: { weekday, opensAt: '09:00', closesAt: '20:00' },
    });
  }

  // Disponibilidad de ejemplo por profesional (lunes a viernes, dentro del horario general).
  for (const professional of [facial, unas, pilates]) {
    for (let weekday = 1; weekday <= 5; weekday += 1) {
      await db.professionalAvailability.upsert({
        where: {
          // No hay unique compuesto declarado; se evita duplicar con findFirst.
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
