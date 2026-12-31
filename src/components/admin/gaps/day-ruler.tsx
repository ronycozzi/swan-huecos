import { cn } from '@/lib/cn';
import { formatClock, formatDuration } from '@/components/admin/gaps/format';

type Range = { start: number; end: number };

type DayRulerProps = {
  /** Lo que mide la regla: de apertura a cierre. */
  day: Range;
  booked: Range[];
  gap: Range;
  /** Lo que ocuparía la persona que se está mirando, dentro del hueco. */
  previewMinutes?: number;
  recovered: boolean;
};

const LABEL_EVERY = 3 * 60;

/**
 * El día de una profesional sobre la misma regla del tiempo de la portada.
 *
 * Lo tomado va lleno y el hueco va calado: se ve de un vistazo qué tan grande
 * es el lugar y si quedó en medio de un día cargado o suelto en una tarde
 * vacía. Es un dibujo de lo que la fila ya dice en texto, por eso no se lee en
 * voz alta.
 */
export function DayRuler({ day, booked, gap, previewMinutes, recovered }: DayRulerProps) {
  const span = day.end - day.start;
  const place = ({ start, end }: Range) => ({
    left: `${((Math.max(start, day.start) - day.start) / span) * 100}%`,
    width: `${((Math.min(end, day.end) - Math.max(start, day.start)) / span) * 100}%`,
  });

  const hours: number[] = [];
  for (let at = Math.ceil(day.start / 60) * 60; at <= day.end; at += 60) hours.push(at);
  const labels = hours.filter((at) => (at - hours[0]) % LABEL_EVERY === 0);
  const preview = previewMinutes ? Math.min(previewMinutes, gap.end - gap.start) : 0;

  return (
    <div aria-hidden className="mt-3 select-none">
      <div className="relative h-9 border-b border-border-strong">
        {hours.map((at) => (
          <span
            key={at}
            className={cn(
              'absolute bottom-0 w-px bg-border-strong',
              (at - hours[0]) % LABEL_EVERY === 0 ? 'h-2.5' : 'h-1.5',
            )}
            style={{ left: `${((at - day.start) / span) * 100}%` }}
          />
        ))}
        {booked.map((range) => (
          <span
            key={range.start}
            className="absolute bottom-0 top-2 border-r border-surface-solid bg-champagne/45"
            style={place(range)}
          />
        ))}
        <span
          className={cn(
            '@container absolute bottom-0 top-0 flex items-center overflow-hidden border transition-colors duration-300',
            recovered ? 'bg-success' : 'bg-surface-solid',
          )}
          // En línea: el `* { border-color }` de globals.css no está en una capa
          // y le gana a cualquier clase `border-*` de Tailwind.
          style={{
            ...place(gap),
            borderColor: recovered ? 'var(--semantic-success)' : 'var(--accent-wine)',
          }}
        >
          <span
            className={cn(
              'absolute inset-y-0 left-0 bg-wine/20 transition-[width] duration-300 ease-[var(--ease-fluid)]',
              recovered && 'hidden',
            )}
            style={{ width: `${(preview / (gap.end - gap.start)) * 100}%` }}
          />
          {/* Sólo si entra entero: cortado, "1 h 15" se leía "1 h 1". */}
          <span
            className={cn(
              'relative hidden whitespace-nowrap px-1 font-mono tracking-tight text-[0.6875rem] tabular-nums @min-[3rem]:block',
              recovered ? 'text-surface-solid' : 'text-wine',
            )}
          >
            {formatDuration(gap.end - gap.start)}
          </span>
        </span>
      </div>
      <div className="relative mt-1 h-4 font-mono text-[0.6875rem] tabular-nums text-text-secondary">
        {labels.map((at) => (
          <span
            key={at}
            className={cn('absolute', at !== hours[0] && '-translate-x-1/2')}
            style={{ left: `${((at - day.start) / span) * 100}%` }}
          >
            {formatClock(at)}
          </span>
        ))}
      </div>
    </div>
  );
}
