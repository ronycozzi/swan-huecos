import Link from 'next/link';

import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Table, TableHead, TableHeadCell, TableBody, TableRow, TableCell } from '@/components/ui/table';
import { EmptyState } from '@/components/ui/empty-state';
import { ProfessionalRowActions } from '@/components/admin/professional-row-actions';
import { getAllProfessionalsAdmin } from '@/lib/queries/admin-catalog';

export const dynamic = 'force-dynamic';

export default async function AdminProfesionalesPage() {
  const professionals = await getAllProfessionalsAdmin();

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-medium text-text-primary">Profesionales</h1>
          <p className="mt-1 text-sm text-text-secondary">
            {professionals.length} profesional{professionals.length === 1 ? '' : 'es'} en el equipo.
          </p>
        </div>
        <Button href="/admin/profesionales/nuevo" variant="primary">
          Nueva profesional
        </Button>
      </div>

      <div className="mt-6">
        {professionals.length === 0 ? (
          <div className="border border-border bg-surface-solid">
            <EmptyState
              title="Todavía no hay profesionales"
              description="Creá la primera para poder asignarla a servicios y horarios."
            />
          </div>
        ) : (
          <Table>
            <TableHead>
              <TableHeadCell>Orden</TableHeadCell>
              <TableHeadCell>Nombre</TableHeadCell>
              <TableHeadCell>Especialidad</TableHeadCell>
              <TableHeadCell>Landing</TableHeadCell>
              <TableHeadCell>Estado</TableHeadCell>
              <TableHeadCell>Acciones</TableHeadCell>
            </TableHead>
            <TableBody>
              {professionals.map((professional) => (
                <TableRow key={professional.id}>
                  <TableCell className="text-text-secondary">{professional.displayOrder}</TableCell>
                  <TableCell>
                    <Link
                      href={`/admin/profesionales/${professional.id}`}
                      className="font-medium text-text-primary hover:text-champagne-dark"
                    >
                      {professional.name}
                    </Link>
                  </TableCell>
                  <TableCell className="text-text-secondary">
                    {professional.specialty ?? '—'}
                  </TableCell>
                  <TableCell>
                    <Badge tone={professional.visibleOnLanding ? 'success' : 'neutral'}>
                      {professional.visibleOnLanding ? 'Visible' : 'Oculta'}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <Badge tone={professional.active ? 'success' : 'neutral'}>
                      {professional.active ? 'Activa' : 'Inactiva'}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <ProfessionalRowActions
                      professionalId={professional.id}
                      active={professional.active}
                      visibleOnLanding={professional.visibleOnLanding}
                    />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>
    </div>
  );
}
