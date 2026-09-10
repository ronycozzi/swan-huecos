import { sumAddOnMinutes } from '@/lib/availability/add-on-duration';
import { isErasedClient } from '@/lib/client-erasure';
import type { Locale } from '@/lib/i18n/locale-client';
import { getAdminMessages } from '@/lib/i18n/admin-messages';

/**
 * Los tres datos de un turno que el panel tenía guardados y no mostraba, o
 * mostraba en una pantalla sí y en la otra no.
 *
 * Viven acá y no repetidos en Reservas y en Calendario > Día porque la
 * asimetría entre esas dos pantallas ES el bug: los adicionales se agregaron
 * a Reservas —la pantalla de archivo— y no a Calendario > Día, que es la que
 * la dueña abre para correr la jornada. Leía "14:00 · Manicura", calculaba
 * que a las 14:45 estaba libre, y el turno duraba noventa minutos.
 */

/**
 * Los adicionales reservados, con los minutos que suman.
 *
 * Se renderiza desde el snapshot del propio turno y no del catálogo vivo, así
 * que renombrar o repreciar un adicional no reescribe la historia de una
 * reserva que ya pasó.
 */
export function AppointmentAddOns({
  addOns,
}: {
  addOns: { id: string; name: string; durationMinutes: number }[];
}) {
  if (addOns.length === 0) return null;
  const extraMinutes = sumAddOnMinutes(addOns);

  return (
    <p className="mt-1 text-xs leading-relaxed text-wine">
      + {addOns.map((addOn) => addOn.name).join(' · ')}
      {extraMinutes > 0 ? ` (+${extraMinutes} min)` : null}
    </p>
  );
}

/**
 * Lo que la clienta escribió en "Observaciones".
 *
 * Se guardaba y no se mostraba en ninguna pantalla. Ahí es donde entra "soy
 * alérgica a la parafina" o "vengo con la nena, dejá 10 minutos más":
 * información que cambia cómo se prepara el turno y de la que el salón sólo
 * se enteraba si la clienta la repetía al llegar. Va destacado, no como un
 * comentario decorativo al pie.
 */
export function AppointmentNotes({ notes, locale }: { notes: string | null; locale: Locale }) {
  if (!notes?.trim()) return null;
  const { text: t } = getAdminMessages(locale);
  return (
    <p className="mt-2 border-l-2 border-champagne-dark bg-champagne-soft/50 px-3 py-2 text-xs leading-relaxed text-text-primary">
      <span className="font-semibold">{t('Observaciones:', 'Notes:')} </span>
      {notes.trim()}
    </p>
  );
}

/**
 * El teléfono como enlace `tel:`.
 *
 * La dueña usa el panel desde el celular entre clienta y clienta. Era un
 * `<span>` de 12px: para llamar tenía que memorizar el número o copiarlo a
 * mano. El patrón ya existía en el bloque de reservas sin avisar del
 * Dashboard, con el área táctil ampliada a propósito; en las dos pantallas
 * donde más se usa, faltaba.
 */
export function ClientPhone({ phone }: { phone: string }) {
  // Una clienta que pidió el borrado de sus datos no tiene teléfono que
  // mostrar. Se decide acá y no en cada pantalla: el día que alguien agregue
  // una sexta lista de turnos, va a heredar el comportamiento correcto sin
  // acordarse de esto.
  if (isErasedClient(phone)) return null;

  return (
    <a
      href={`tel:${phone.replace(/[^\d+]/g, '')}`}
      className="-my-1 inline-block py-1 font-mono text-xs tabular-nums text-champagne-dark underline-offset-2 hover:underline"
    >
      {phone}
    </a>
  );
}

/**
 * El nombre de la clienta, o la marca de que sus datos fueron borrados.
 *
 * Se muestra distinto a propósito: si dijera un nombre vacío o un guión, la
 * dueña pensaría que falta cargar el dato. Acá falta porque alguien pidió que
 * faltara, y eso es información.
 */
export function ClientName({
  client,
}: {
  client: { firstName: string; lastName: string; phone: string };
}) {
  if (isErasedClient(client.phone)) {
    return <span className="italic text-text-secondary/70">{client.firstName}</span>;
  }
  return (
    <>
      {client.firstName} {client.lastName}
    </>
  );
}
