'use client';

import { useActionState, useState } from 'react';

import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { ErrorState } from '@/components/ui/error-state';
import { WEEKDAY_LABELS } from '@/lib/weekday-labels';
import { updateProfessionalAvailability } from '@/lib/actions/admin-schedule';

const WEEKDAYS = [0, 1, 2, 3, 4, 5, 6];

type AvailabilityRow = { weekday: number; startsAt: string; endsAt: string };

type ProfessionalAvailabilityFormProps = {
  professionalId: string;
  initial: AvailabilityRow[];
};

export function ProfessionalAvailabilityForm({
  professionalId,
  initial,
}: ProfessionalAvailabilityFormProps) {
  const action = updateProfessionalAvailability.bind(null, professionalId);
  const [error, formAction, isPending] = useActionState(action, undefined);
  const byWeekday = new Map(initial.map((row) => [row.weekday, row]));
  const [openDays, setOpenDays] = useState<Record<number, boolean>>(() =>
    Object.fromEntries(WEEKDAYS.map((weekday) => [weekday, byWeekday.has(weekday)])),
  );

  return (
    <form action={formAction} className="flex flex-col gap-4">
      {error ? <ErrorState title="No pudimos guardar la disponibilidad" description={error} /> : null}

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
                    label="Desde"
                    size="sm"
                    type="time"
                    name={`startsAt-${weekday}`}
                    defaultValue={row?.startsAt ?? '09:00'}
                  />
                  <Input
                    label="Hasta"
                    size="sm"
                    type="time"
                    name={`endsAt-${weekday}`}
                    defaultValue={row?.endsAt ?? '20:00'}
                  />
                </div>
              ) : (
                <span className="text-sm text-text-secondary">No trabaja</span>
              )}
            </div>
          );
        })}
      </div>

      <div className="flex justify-end">
        <Button variant="primary" disabled={isPending}>
          {isPending ? 'Guardando…' : 'Guardar disponibilidad'}
        </Button>
      </div>
    </form>
  );
}
