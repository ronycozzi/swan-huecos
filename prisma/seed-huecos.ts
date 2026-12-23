import 'dotenv/config';

import { PrismaPg } from '@prisma/adapter-pg';

import { PrismaClient } from '../src/generated/prisma/client';
import {
  businessAddDays,
  businessDateAtMinutes,
  businessStartOfDay,
  businessWeekday,
} from '../src/lib/business-time';
import { generatePublicCode } from '../src/lib/public-code';

const db = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

/**
 * Una semana de agenda inventada para ver Huecos con algo adentro: turnos
 * tomados, algunos cancelados y gente esperando. Todos los nombres y teléfonos
 * son ficticios. Necesita `db:seed` antes.
 *
 * Se puede volver a correr: sólo borra y vuelve a crear a SUS clientas, que se
 * reconocen por el prefijo del teléfono.
 */
const FAKE_PHONE = '+5493515550';

type Name = [first: string, last: string];
type Booked = [day: number, time: string, service: string, client: Name];

const TAKEN: Booked[] = [
  [1, '09:30', 'unas', ['Milagros', 'Funes']],
  [1, '11:00', 'pestanas', ['Rocío', 'Paz']],
  [1, '17:00', 'unas', ['Belén', 'Heredia']],
  [1, '10:00', 'tratamientos-faciales', ['Julieta', 'Godoy']],
  [1, '16:00', 'tratamientos-corporales', ['Agustina', 'Vera']],
  [2, '10:00', 'depilacion-definitiva', ['Martina', 'Luna']],
  [2, '12:00', 'depilacion-definitiva', ['Pilar', 'Sosa']],
  [2, '15:00', 'depilacion-definitiva', ['Delfina', 'Ríos']],
  [2, '09:00', 'unas', ['Carla', 'Bustos']],
  [2, '14:30', 'pestanas', ['Abril', 'Nieto']],
  [3, '09:00', 'tratamientos-faciales', ['Renata', 'Olmos']],
  [3, '13:00', 'tratamientos-corporales', ['Guadalupe', 'Mena']],
  [4, '10:30', 'unas', ['Candela', 'Roldán']],
];

const CANCELLED: Booked[] = [
  [1, '14:00', 'pestanas', ['Victoria', 'Lucero']],
  [1, '12:00', 'tratamientos-faciales', ['Lara', 'Moyano']],
  [2, '11:00', 'unas', ['Emilia', 'Castro']],
  [2, '17:00', 'depilacion-definitiva', ['Josefina', 'Arce']],
  [3, '10:30', 'tratamientos-corporales', ['Bianca', 'Ferreyra']],
  [4, '16:00', 'unas', ['Morena', 'Tello']],
  [5, '09:30', 'depilacion-definitiva', ['Sol', 'Quiroga']],
  [5, '15:00', 'pestanas', ['Isabella', 'Ponce']],
];

const WAITING: [
  client: Name,
  service: string,
  window: 'any' | 'morning' | 'afternoon',
  days: number,
][] = [
  [['Ana', 'Ruiz'], 'unas', 'afternoon', 9],
  [['Camila', 'Ortega'], 'pestanas', 'any', 6],
  [['Lucía', 'Peralta'], 'unas', 'any', 5],
  [['Sofía', 'Maldonado'], 'tratamientos-faciales', 'any', 4],
  [['Micaela', 'Torres'], 'depilacion-definitiva', 'afternoon', 4],
  [['Paula', 'Ibarra'], 'tratamientos-corporales', 'morning', 3],
  [['Valentina', 'Suárez'], 'unas', 'morning', 2],
  [['Florencia', 'Aguirre'], 'pestanas', 'afternoon', 2],
  [['Noelia', 'Cabrera'], 'tratamientos-faciales', 'morning', 1],
  [['Daniela', 'Vega'], 'depilacion-definitiva', 'afternoon', 0],
];

async function main() {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Seed de Huecos bloqueado: NODE_ENV=production. Son datos inventados.');
  }

  const old = { client: { phone: { startsWith: FAKE_PHONE } } };
  await db.waitlistEntry.deleteMany({ where: old });
  await db.appointment.deleteMany({ where: old });
  await db.client.deleteMany({ where: old.client });

  const services = await db.service.findMany({ include: { professionals: true } });
  const serviceBySlug = (slug: string) => {
    const service = services.find((row) => row.slug === slug);
    if (!service) throw new Error(`Falta el servicio "${slug}". Corré antes npm run db:seed.`);
    return service;
  };

  // Los próximos días en que el salón abre. El domingo no cuenta.
  const days: Date[] = [];
  for (let offset = 1; days.length < 5; offset += 1) {
    const date = businessAddDays(businessStartOfDay(new Date()), offset);
    if (businessWeekday(date) !== 0) days.push(date);
  }

  let phone = 100;
  const createClient = ([firstName, lastName]: Name) => {
    phone += 1;
    return db.client.create({ data: { firstName, lastName, phone: `${FAKE_PHONE}${phone}` } });
  };

  for (const [rows, cancelled] of [
    [TAKEN, false],
    [CANCELLED, true],
  ] as const) {
    for (const [day, time, slug, name] of rows) {
      const service = serviceBySlug(slug);
      const client = await createClient(name);
      const [hours, minutes] = time.split(':').map(Number);
      const startsAt = businessDateAtMinutes(days[day - 1], hours * 60 + minutes);
      await db.appointment.create({
        data: {
          publicCode: generatePublicCode(),
          clientId: client.id,
          serviceId: service.id,
          professionalId: service.professionals[0].professionalId,
          startsAt,
          endsAt: new Date(startsAt.getTime() + service.durationMinutes * 60_000),
          status: cancelled ? 'cancelled_by_client' : 'confirmed',
          cancelledAt: cancelled ? new Date() : null,
          cancellationReason: cancelled ? 'Avisó que no puede venir' : null,
          serviceNameSnapshot: service.name,
          servicePriceSnapshot: service.price,
          servicePriceVisibleSnapshot: service.priceVisible,
          serviceDurationMinutesSnapshot: service.durationMinutes,
        },
      });
    }
  }

  for (const [name, slug, window, daysAgo] of WAITING) {
    const client = await createClient(name);
    await db.waitlistEntry.create({
      data: {
        clientId: client.id,
        serviceId: serviceBySlug(slug).id,
        window,
        createdAt: new Date(Date.now() - daysAgo * 86_400_000),
      },
    });
  }

  console.log(
    `Huecos: ${TAKEN.length} turnos, ${CANCELLED.length} cancelados y ${WAITING.length} personas en espera.`,
  );
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
