'use client';

import { useActionState, useState } from 'react';

import { Table, TableHead, TableHeadCell, TableBody, TableRow, TableCell } from '@/components/ui/table';
import { EmptyState } from '@/components/ui/empty-state';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import { ErrorState } from '@/components/ui/error-state';
import { ExceptionRowDelete } from '@/components/admin/exception-row-delete';
import { createException } from '@/lib/actions/admin-schedule';

// `AvailabilityException.date` is a @db.Date column — a pure calendar date
// with no time-of-day meaning, stored/read as UTC midnight. Formatting it in
// the local timezone would show the wrong day for any negative UTC offset
// (e.g. Argentina, UTC-3) — force UTC so the calendar date reads correctly.
const dateFormatter = new Intl.DateTimeFormat('es', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});

export type ExceptionRow = {
  id: string;
  date: Date;
  isClosed: boolean;
  startsAt: string | null;
  endsAt: string | null;
  reason: string | null;
  professional: { name: string } | null;
};

type ExceptionsPanelProps = {
  exceptions: ExceptionRow[];
  professionals: { id: string; name: string }[];
};

export function ExceptionsPanel({ exceptions, professionals }: ExceptionsPanelProps) {
  const [error, formAction, isPending] = useActionState(createException, undefined);
  const [isClosed, setIsClosed] = useState(true);

  return (
    <div className="flex flex-col gap-8">
      {exceptions.length === 0 ? (
        <div className="border border-border bg-surface-solid">
          <EmptyState
            title="No hay excepciones cargadas"
            description="Agregá feriados, vacaciones o bloqueos puntuales con el formulario de abajo."
          />
        </div>
      ) : (
        <Table>
          <TableHead>
            <TableHeadCell>Fecha</TableHeadCell>
            <TableHeadCell>Alcance</TableHeadCell>
            <TableHeadCell>Tipo</TableHeadCell>
            <TableHeadCell>Motivo</TableHeadCell>
            <TableHeadCell>Acciones</TableHeadCell>
          </TableHead>
          <TableBody>
            {exceptions.map((exception) => (
              <TableRow key={exception.id}>
                <TableCell>{dateFormatter.format(exception.date)}</TableCell>
                <TableCell className="text-text-secondary">
                  {exception.professional ? exception.professional.name : 'Todo el negocio'}
                </TableCell>
                <TableCell>
                  <Badge tone={exception.isClosed ? 'danger' : 'warning'}>
                    {exception.isClosed
                      ? 'Cerrado'
                      : `${exception.startsAt ?? '—'}–${exception.endsAt ?? '—'}`}
                  </Badge>
                </TableCell>
                <TableCell className="text-text-secondary">{exception.reason ?? '—'}</TableCell>
                <TableCell>
                  <ExceptionRowDelete id={exception.id} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}

      <form action={formAction} className="flex max-w-2xl flex-col gap-4 border-t border-border pt-8">
        <p className="font-body text-[0.75rem] font-semibold uppercase tracking-[0.14em] text-text-secondary">
          Nueva excepción
        </p>
        {error ? <ErrorState title="No pudimos guardar la excepción" description={error} /> : null}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input label="Fecha" name="date" type="date" required />
          <Select label="Alcance" name="professionalId" defaultValue="">
            <option value="">Todo el negocio</option>
            {professionals.map((professional) => (
              <option key={professional.id} value={professional.id}>
                {professional.name}
              </option>
            ))}
          </Select>
        </div>

        <Checkbox
          label="Día cerrado (feriado, vacaciones)"
          name="isClosed"
          checked={isClosed}
          onChange={(e) => setIsClosed(e.target.checked)}
        />

        {!isClosed ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input label="Desde" name="startsAt" type="time" />
            <Input label="Hasta" name="endsAt" type="time" />
          </div>
        ) : null}

        <Textarea label="Motivo (opcional)" name="reason" rows={2} />

        <div className="flex justify-end">
          <Button variant="primary" disabled={isPending}>
            {isPending ? 'Guardando…' : 'Agregar excepción'}
          </Button>
        </div>
      </form>
    </div>
  );
}
