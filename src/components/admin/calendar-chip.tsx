import Link from 'next/link';

import { cn } from '@/lib/cn';
import type { SemanticTone } from '@/components/ui/status-indicator';
import { APPOINTMENT_STATUS_TONE, appointmentStatusLabel } from '@/lib/appointment-status';
import type { Locale } from '@/lib/i18n/locale-client';

type AppointmentChipProps = {
  time: string;
  title: string;
  status: string;
  href: string;
  locale: Locale;
};

// cancelled_by_client, cancelled_by_staff, and expired all share the same
// `neutral` tone (the app-wide tone vocabulary is deliberately closed at 4
// — see status-indicator.tsx) and this chip shows no separate status text
// otherwise, so all three rendered as visually identical gray chips in the
// month/week grid. Prefixing the label for exactly these lets an admin
// scanning the calendar tell "client cancelled" from "staff cancelled" from
// "timed out unconfirmed" without opening the day. Pending/confirmed are
// left alone — those are already unambiguous via their own distinct tones.
const NEEDS_STATUS_PREFIX = new Set([
  'cancelled_by_client',
  'cancelled_by_staff',
  'expired',
  'no_show',
]);

/**
 * El turno dentro de la celda del día: dos renglones, no uno.
 *
 * En una línea la hora y el tratamiento se peleaban el mismo ancho de celda
 * (~190px en un mes a pantalla completa), y el que perdía siempre era el
 * tratamiento: "13:00 Uñas" entraba, pero "Tratamientos corporales" salía
 * como "Tratamie…". O sea, la mitad de la información que se busca en un
 * calendario —qué se hace ese día— no estaba. Apilados, la hora ocupa su
 * propio renglón en mono grande y el nombre se lleva el ancho entero.
 *
 * El color hace DOS cosas y ninguna es escribir: una barra al ras de 4px y un
 * tinte de fondo, los dos en la tinta semántica del estado (los mismos que ya
 * usan los Badge, al 12% de opacidad). El texto, en cambio, va en tinta plena
 * — el error de la versión vieja era pintar borde, fondo Y texto del mismo
 * color pálido, que a 11px es un rectángulo de color con algo ilegible
 * adentro. Verde/ámbar/rojo/gris se distinguen de un vistazo desde el otro
 * lado del mostrador, y lo escrito se lee de cerca.
 */
// Clases literales y no armadas con `replace`: Tailwind escanea el código
// fuente, así que una clase construida en runtime no existe en el CSS final y
// la barra sale sin color.
const chipClasses: Record<SemanticTone, string> = {
  success: 'border-success bg-success-surface',
  warning: 'border-warning bg-warning-surface',
  danger: 'border-danger bg-danger-surface',
  neutral: 'border-neutral bg-neutral-surface',
};

export function AppointmentChip({ time, title, status, href, locale }: AppointmentChipProps) {
  const tone = APPOINTMENT_STATUS_TONE[status] ?? 'neutral';
  const isCancelled = status.startsWith('cancelled') || status === 'expired';

  return (
    <Link
      href={href}
      className={cn(
        'block border-l-4 py-1 pl-2 pr-1.5 text-left font-body transition-shadow',
        // Un aro hacia adentro en vez de cambiar el fondo: el tinte de fondo
        // ES el estado, y pisarlo al pasar el mouse borraba justo el dato.
        'hover:ring-1 hover:ring-inset hover:ring-border-strong',
        chipClasses[tone],
      )}
    >
      <span
        className={cn(
          'block whitespace-nowrap font-mono text-sm font-semibold leading-none tabular-nums',
          isCancelled ? 'text-text-secondary line-through' : 'text-text-primary',
        )}
      >
        {time}
      </span>
      <span
        className={cn(
          // Dos renglones antes de cortar: la celda de un mes mide ~130px y
          // "Tratamientos corporales" no entra en uno solo, pero entra en dos.
          'mt-1 line-clamp-2 text-xs leading-tight',
          isCancelled ? 'text-text-secondary' : 'text-text-primary',
        )}
      >
        {NEEDS_STATUS_PREFIX.has(status) ? (
          <span className="font-semibold">{appointmentStatusLabel(status, locale)}: </span>
        ) : null}
        {title}
      </span>
    </Link>
  );
}
