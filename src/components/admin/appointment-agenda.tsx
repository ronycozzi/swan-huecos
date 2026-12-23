import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/cn';
import { appointmentStatusLabel, APPOINTMENT_STATUS_TONE } from '@/lib/appointment-status';
import { BUSINESS_TIME_ZONE, businessIsoDate } from '@/lib/business-time';
import type { Locale } from '@/lib/i18n/locale-client';
import { getAdminMessages } from '@/lib/i18n/admin-messages';

/**
 * La agenda del salón, como una tabla de horarios y no como una planilla.
 *
 * Antes esta pantalla era una lista donde el horario, el servicio, la clienta
 * y el estado pesaban visualmente lo mismo, en un renglón de 14px. La dueña la
 * abre desde el celular entre clienta y clienta para contestar una de tres
 * preguntas —¿quién viene ahora?, ¿de quién es este código que me mandaron?,
 * ¿qué pasó con el turno de tal?— y ninguna se contestaba de un vistazo.
 *
 * La hora es la columna vertebral. El proyecto ya decidió que los números
 * viven en la mono (ver el comentario de `layout.tsx` sobre la capa
 * tipográfica utilitaria); acá esa decisión se lleva hasta el final: un riel
 * angosto y rígido de horas grandes, y al lado un bloque que respira. El
 * tratamiento pasa a la serif editorial, que el panel casi no usaba, porque
 * es el segundo dato que se busca. La clienta va abajo, en cuerpo de texto.
 *
 * Una sola maqueta para teléfono y escritorio, en vez de una lista de
 * tarjetas más una tabla de siete columnas emitidas las dos a la vez. Una
 * tabla sirve para comparar filas columna por columna; acá cada turno es un
 * registro que se lee entero, así que una lista es más honesta semánticamente
 * y la mitad de DOM.
 */

/**
 * 24 horas, explícito.
 *
 * `es-AR` sin `hour12` devuelve "01:00 p. m.", que en el riel de horas se
 * partía en tres renglones y rompía la columna entera. Una agenda de trabajo
 * se lee en 24 horas: es más corto, ordena solo, y es como habla el horario
 * del negocio en el resto del sistema (`opensAt: '09:00'`).
 */
export function formatBusinessTime(date: Date, locale: Locale): string {
  return new Intl.DateTimeFormat(locale === 'en' ? 'en-US' : 'es-AR', {
    timeZone: BUSINESS_TIME_ZONE,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date);
}

/** Agrupa turnos por día del NEGOCIO, conservando el orden recibido. */
export function groupByBusinessDay<T extends { startsAt: Date }>(
  appointments: T[],
): { isoDate: string; items: T[] }[] {
  const days: { isoDate: string; items: T[] }[] = [];
  for (const appointment of appointments) {
    const isoDate = businessIsoDate(appointment.startsAt);
    const last = days[days.length - 1];
    if (last?.isoDate === isoDate) last.items.push(appointment);
    else days.push({ isoDate, items: [appointment] });
  }
  return days;
}

/**
 * La costura entre un día y el siguiente.
 *
 * Una regla que corre hasta el borde con la fecha montada encima — el recurso
 * de una cabecera editorial, no un `<h3>` suelto. Es lo que le da ritmo a la
 * lista: bloques densos, aire, bloques densos.
 */
export function AgendaDayHeading({
  isoDate,
  count,
  countLabel,
  todayIso,
  locale,
}: {
  isoDate: string;
  count: number;
  /** Cuando lo que se cuenta no son turnos. */
  countLabel?: string;
  todayIso: string;
  locale: Locale;
}) {
  const isToday = isoDate === todayIso;
  // Mediodía UTC: cualquier hora del día sirve para formatear la fecha, y esta
  // no se corre de día en ninguna zona horaria razonable.
  const { text: t } = getAdminMessages(locale);
  const label = new Intl.DateTimeFormat(locale === 'en' ? 'en-US' : 'es-AR', {
    timeZone: BUSINESS_TIME_ZONE,
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(new Date(`${isoDate}T12:00:00Z`));

  return (
    <div className="flex items-center gap-3 border-b border-border bg-bg-secondary/70 px-4 py-2.5 sm:px-5">
      {isToday ? <span aria-hidden className="h-1.5 w-1.5 shrink-0 rounded-full bg-wine" /> : null}
      <p
        className={cn(
          'font-mono text-[0.6875rem] uppercase tracking-[0.16em]',
          isToday ? 'font-semibold text-wine' : 'text-champagne-dark',
        )}
      >
        {isToday ? `${t('Hoy', 'Today')} · ` : ''}
        {label}
      </p>
      <span aria-hidden className="h-px min-w-4 flex-1 bg-border" />
      <p className="shrink-0 font-mono text-[0.6875rem] tabular-nums text-text-secondary">
        {countLabel ??
          (count === 1
            ? t('1 turno', '1 appointment')
            : t(`${count} turnos`, `${count} appointments`))}
      </p>
    </div>
  );
}

/**
 * Una fila de la agenda.
 *
 * `children` recibe lo que cambia entre pantallas (acciones, observaciones,
 * teléfono) para que Reservas y Calendario > Día compartan la estructura sin
 * que ninguna de las dos tenga que conocer a la otra.
 */
export function AgendaRow({
  startsAt,
  endsAt,
  serviceName,
  status,
  professionalName,
  clientSlot,
  publicCode,
  footer,
  children,
  locale,
}: {
  startsAt: Date;
  endsAt: Date;
  serviceName: string;
  status: string;
  professionalName: string;
  /** El nombre de la clienta, ya resuelto (puede estar borrado a pedido). */
  clientSlot: React.ReactNode;
  publicCode?: string;
  /** Acciones raras o sobre la persona: van al pie, en el peso más bajo. */
  footer?: React.ReactNode;
  children?: React.ReactNode;
  locale: Locale;
}) {
  const tone = APPOINTMENT_STATUS_TONE[status] ?? 'neutral';
  const isCancelled = status.startsWith('cancelled') || status === 'expired';

  return (
    <li className="grid grid-cols-[3.5rem_1fr] gap-x-3 px-4 py-4 sm:gap-x-4 sm:px-5">
      {/* El riel. Alineado a la derecha para que los dos puntos de todas las
          horas caigan en la misma vertical: es lo que lo hace legible como
          columna y no como una lista de números sueltos. */}
      <div className="pt-0.5 text-right">
        <p
          className={cn(
            // `whitespace-nowrap`: el riel sólo funciona si todas las horas
            // ocupan exactamente el mismo ancho y una línea.
            'whitespace-nowrap font-mono text-xl font-medium leading-none tracking-tight tabular-nums sm:text-2xl',
            isCancelled ? 'text-text-secondary/50 line-through' : 'text-text-primary',
          )}
        >
          {formatBusinessTime(startsAt, locale)}
        </p>
        <p className="mt-1.5 whitespace-nowrap font-mono text-[0.6875rem] tabular-nums text-text-secondary/70">
          {formatBusinessTime(endsAt, locale)}
        </p>
      </div>

      {/* El bloque de contenido, separado del riel por una regla vertical: la
          señal de "tabla de horarios" que convierte dos columnas sueltas en
          una estructura. */}
      <div className="min-w-0 border-l border-border pl-4 sm:pl-5">
        {/* `flex-wrap` + `ml-auto` en vez de `justify-between`: en el teléfono
            "Tratamientos faciales" y "Cancelado (staff)" no entran juntos, y
            con una sola línea la etiqueta se montaba encima del título (el
            `shrink-0` de la etiqueta gana, y una palabra larga no se parte).
            Así baja a su propio renglón y sigue pegada a la derecha, que es
            lo que la vuelve una columna de estado y no un adorno suelto. */}
        <div className="flex flex-wrap items-start gap-x-3 gap-y-1.5">
          <h3
            className={cn(
              'min-w-0 break-words font-display text-lg font-medium leading-snug tracking-[-0.01em] sm:text-xl',
              isCancelled ? 'text-text-secondary/60' : 'text-text-primary',
            )}
          >
            {serviceName}
          </h3>
          <Badge tone={tone} className="ml-auto mt-0.5 shrink-0">
            {appointmentStatusLabel(status, locale)}
          </Badge>
        </div>

        <p className="mt-1.5 text-sm leading-relaxed text-text-secondary">
          <span className="text-text-primary">{clientSlot}</span>
          <span aria-hidden className="px-1.5 text-text-secondary/40">
            ·
          </span>
          {professionalName}
        </p>

        {children}

        {/* La línea de metadatos: el código de reserva y, si la hay, la acción
            rara sobre la PERSONA (borrar sus datos). Deliberadamente separada
            del grupo de acciones operativas de arriba y en el peso visual más
            bajo de la fila: es lo que menos se usa y lo que peor se deshace. */}
        {publicCode || footer ? (
          <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1">
            {publicCode ? (
              <p className="font-mono text-[0.625rem] uppercase tracking-[0.14em] text-text-secondary/60">
                {publicCode}
              </p>
            ) : null}
            {footer}
          </div>
        ) : null}
      </div>
    </li>
  );
}
