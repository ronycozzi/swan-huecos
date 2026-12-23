import { z } from 'zod';

import { isValidIsoDate } from '@/lib/calendar-range';
import { isValidPhone, MAX_NAME_LENGTH } from '@/lib/validation/contact';
import { isValidEntityId } from '@/lib/validation/entity-id';
import { isContactablePhone } from '@/lib/whatsapp';

/**
 * El contrato de Huecos y de la lista de espera, en un solo lugar.
 *
 * Lo importan el formulario, el cliente HTTP y las rutas de la API. Si el
 * formulario deja pasar algo —o alguien le pega a la API sin formulario— el
 * servidor lo rechaza con el mismo texto, porque es literalmente el mismo
 * esquema.
 */

export const WAITLIST_WINDOWS = ['any', 'morning', 'afternoon'] as const;
export type WaitlistWindow = (typeof WAITLIST_WINDOWS)[number];

const entityId = (message: string) => z.string(message).refine(isValidEntityId, message);

const personName = (required: string) =>
  z
    .string(required)
    .trim()
    .min(1, required)
    .max(MAX_NAME_LENGTH, `Usá ${MAX_NAME_LENGTH} letras como máximo.`);

export const newWaitlistEntrySchema = z.object({
  firstName: personName('Escribí el nombre.'),
  lastName: personName('Escribí el apellido.'),
  phone: z
    .string('Escribí el teléfono.')
    .trim()
    .min(1, 'Escribí el teléfono.')
    .refine(
      (phone) => isValidPhone(phone) && isContactablePhone(phone),
      'Revisá el teléfono: va con código de área, por ejemplo 351 555 0134.',
    ),
  serviceId: entityId('Elegí un servicio.'),
  window: z.enum(WAITLIST_WINDOWS, 'Elegí en qué horario puede.'),
});
export type NewWaitlistEntry = z.infer<typeof newWaitlistEntrySchema>;

export const assignGapSchema = z.object({
  entryId: entityId('Elegí a quién darle el turno.'),
});

/** Un filtro inválido en la URL se ignora; no es motivo para mostrar un error. */
const optionalId = z.string().refine(isValidEntityId).optional().catch(undefined);
const pageNumber = z.coerce.number().int().min(1).max(999).catch(1);

export const gapFiltersSchema = z.object({
  servicio: optionalId,
  profesional: optionalId,
  dia: z.string().refine(isValidIsoDate).optional().catch(undefined),
  pagina: pageNumber,
});
export type GapFilters = z.infer<typeof gapFiltersSchema>;

export const waitlistFiltersSchema = z.object({
  buscar: z.string().trim().max(80).catch(''),
  pagina: pageNumber,
});
export type WaitlistFilters = z.infer<typeof waitlistFiltersSchema>;

export const waitlistEntrySchema = z.object({
  id: z.string(),
  firstName: z.string(),
  lastName: z.string(),
  phone: z.string(),
  serviceName: z.string(),
  durationMinutes: z.number(),
  window: z.enum(WAITLIST_WINDOWS),
  waitingSince: z.string(),
});
export type WaitlistEntryView = z.infer<typeof waitlistEntrySchema>;

const minuteRange = z.object({ start: z.number(), end: z.number() });

export const gapSchema = z.object({
  id: z.string(),
  isoDate: z.string(),
  startsAt: z.string(),
  start: z.number(),
  end: z.number(),
  serviceName: z.string(),
  professionalName: z.string(),
  /** Lo que esa profesional ya tiene tomado ese día. */
  booked: z.array(minuteRange),
  /** Quiénes de la espera entran en este lugar, primero quien más espera. */
  candidates: z.array(waitlistEntrySchema),
});
export type Gap = z.infer<typeof gapSchema>;

export const gapListSchema = z.object({
  gaps: z.array(gapSchema),
  page: z.number(),
  pages: z.number(),
  total: z.number(),
  /** Horas que muestra la regla, en minutos desde las 00:00. */
  day: minuteRange,
  summary: z.object({
    open: z.number(),
    openMinutes: z.number(),
    recoveredThisMonth: z.number(),
    waiting: z.number(),
  }),
});
export type GapList = z.infer<typeof gapListSchema>;

export const waitlistSchema = z.object({
  entries: z.array(waitlistEntrySchema),
  page: z.number(),
  pages: z.number(),
  total: z.number(),
});

export const assignedSchema = z.object({ appointmentId: z.string(), publicCode: z.string() });
export const createdSchema = z.object({ id: z.string() });
export const removedSchema = z.object({ ok: z.literal(true) });

export const apiErrorSchema = z.object({
  error: z.string(),
  fields: z.record(z.string(), z.string()).optional(),
});
export type ApiError = z.infer<typeof apiErrorSchema>;

/** El primer mensaje de cada campo, que es lo que se dibuja debajo del input. */
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const fields: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? '');
    if (key && !(key in fields)) fields[key] = issue.message;
  }
  return fields;
}
