/**
 * The demo copy `prisma/seed.ts` writes, in one place.
 *
 * `lib/launch-readiness.ts` compares against these to tell the owner which
 * services and professionals still carry text the system invented rather
 * than text the salon wrote. It used to keep its own hand-typed copy, and
 * the two drifted exactly the way that always ends: the seed grew a fourth
 * professional bio and the checklist kept comparing against three, so the
 * "Descripciones escritas por ustedes" blocker reported green while two
 * active professionals published a bio nobody at the salon had written.
 * A gate that silently passes is worse than no gate — the owner reads
 * "listo" and publishes.
 *
 * `seed-copy.test.ts` fails if `prisma/seed.ts` ever writes copy that is not
 * registered here, so the two cannot drift again in silence.
 */

/** Bios seeded for the demo professionals. */
export const SEED_PROFESSIONAL_BIOS = [
  'Atención personalizada enfocada en resultados progresivos y bienestar de la piel.',
  'Técnica detallista con foco en la durabilidad y el cuidado de la uña y pestaña natural.',
  'Clases adaptadas a distintos niveles, con seguimiento postural individual.',
  'Sesiones de depilación con atención a la preparación y los cuidados de cada turno.',
] as const;

/** Service descriptions seeded for the demo (short and full). */
export const SEED_SERVICE_COPY = [
  'Opciones de limpieza e hidratación para acompañar las necesidades de cada tipo de piel.',
  'Sesiones de cuidado corporal orientadas al bienestar y la relajación, según tu objetivo.',
  'Clases grupales con cupos reducidos para trabajar fuerza, movilidad, postura y control corporal.',
  'Manicuría, esmaltado semipermanente, esculpidas y cuidado estético de manos y pies.',
  'Lifting o extensiones para definir curvatura, largo o volumen según el efecto que buscás.',
  'Sesiones programadas para reducir de forma progresiva el crecimiento del vello.',
  'Una propuesta de cuidado cosmético para limpiar e hidratar el rostro. Antes del turno, consultanos qué protocolo está disponible y contanos si tu piel es sensible o está bajo tratamiento dermatológico.',
  'Las propuestas corporales pueden variar en técnica, zona y cantidad de sesiones. Antes de reservar, consultanos qué opción está disponible y qué cuidados requiere.',
  'Una práctica guiada que integra respiración, control y movimiento. Las clases proponen ejercicios de fuerza, flexibilidad y equilibrio con progresiones para distintos niveles.',
  'Elegí el servicio según el resultado que buscás: manicuría, pedicuría, esmaltado semipermanente o esculpidas. Antes del turno podés consultar por diseño, retiro previo y mantenimiento.',
  'El lifting realza la curvatura de la pestaña natural; las extensiones agregan largo y densidad. Antes de reservar, indicanos qué técnica buscás y si tenés sensibilidad, irritación o antecedentes de reacción en la zona de los ojos.',
  'Tratamiento por sesiones orientado a reducir el crecimiento del vello. Antes del primer turno, consultanos por las zonas disponibles, la tecnología utilizada, la preparación previa y las posibles contraindicaciones.',
] as const;
