'use client';

import { useActionState, useState } from 'react';

import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { ErrorState } from '@/components/ui/error-state';
import { WEEKDAY_LABELS } from '@/lib/weekday-labels';
import { updateBusinessHours } from '@/lib/actions/admin-schedule';

const WEEKDAYS = [0, 1, 2, 3, 4, 5, 6];

type BusinessHoursRow = { weekday: number; opensAt: string; closesAt: string };

export function BusinessHoursForm({ initial }: { initial: BusinessHoursRow[] }) {
  const [error, formAction, isPending] = useActionState(updateBusinessHours, undefined);
  const byWeekday = new Map(initial.map((row) => [row.weekday, row]));
  const [openDays, setOpenDays] = useState<Record<number, boolean>>(() =>
    Object.fromEntries(WEEKDAYS.map((weekday) => [weekday, byWeekday.has(weekday)])),
  );

  return (
    <form action={formAction} className="flex flex-col gap-4">
      {error ? <ErrorState title="No pudimos guardar el horario" description={error} /> : null}

      <div className="flex flex-col divide-y divide-border border border-border">
        {WEEKDAYS.map((weekday) => {
          const row = byWeekday.get(weekday);
          const isOpen = openDays[weekday];
          return (
            <div key={weekday} className="flex flex-wrap items-center gap-5 p-4">
              <div className="w-36 shrink-0">
                <Checkbox
                  label={WEEKDAY_LABELS[weekday]}
                  name={`open-${weekday}`}
                  defaultChecked={isOpen}
                  onChange={(e) =>
                    setOpenDays((current) => ({ ...current, [weekday]: e.target.checked }))
                  }
                />
              </div>
              {isOpen ? (
                <div className="flex flex-wrap items-center gap-3">
                  <Input
                    label="Abre"
                    size="sm"
                    type="time"
                    name={`opensAt-${weekday}`}
                    defaultValue={row?.opensAt ?? '09:00'}
                  />
                  <Input
                    label="Cierra"
                    size="sm"
                    type="time"
                    name={`closesAt-${weekday}`}
                    defaultValue={row?.closesAt ?? '20:00'}
                  />
                </div>
              ) : (
                <span className="text-sm text-text-secondary">Cerrado</span>
              )}
            </div>
          );
        })}
      </div>

      <div className="flex justify-end">
        <Button variant="primary" disabled={isPending}>
          {isPending ? 'Guardando…' : 'Guardar horario general'}
        </Button>
      </div>
    </form>
  );
}
