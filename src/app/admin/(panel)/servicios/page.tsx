import Link from 'next/link';

import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Table, TableHead, TableHeadCell, TableBody, TableRow, TableCell } from '@/components/ui/table';
import { EmptyState } from '@/components/ui/empty-state';
import { ServiceRowActions } from '@/components/admin/service-row-actions';
import { getAllServicesAdmin } from '@/lib/queries/admin-catalog';
import { formatDuration } from '@/lib/format';

export const dynamic = 'force-dynamic';

export default async function AdminServiciosPage() {
  const services = await getAllServicesAdmin();

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-medium text-text-primary">Servicios</h1>
          <p className="mt-1 text-sm text-text-secondary">
            {services.length} servicio{services.length === 1 ? '' : 's'} en el catálogo.
          </p>
        </div>
        <Button href="/admin/servicios/nuevo" variant="primary">
          Nuevo servicio
        </Button>
      </div>

      <div className="mt-6">
        {services.length === 0 ? (
          <div className="border border-border bg-surface-solid">
            <EmptyState
              title="Todavía no hay servicios"
              description="Creá el primero para que aparezca en la landing y en el flujo de reserva."
            />
          </div>
        ) : (
          <Table>
            <TableHead>
              <TableHeadCell>Orden</TableHeadCell>
              <TableHeadCell>Servicio</TableHeadCell>
              <TableHeadCell>Categoría</TableHeadCell>
              <TableHeadCell>Duración</TableHeadCell>
              <TableHeadCell>Precio</TableHeadCell>
              <TableHeadCell>Estado</TableHeadCell>
              <TableHeadCell>Acciones</TableHeadCell>
            </TableHead>
            <TableBody>
              {services.map((service) => (
                <TableRow key={service.id}>
                  <TableCell className="text-text-secondary">{service.displayOrder}</TableCell>
                  <TableCell>
                    <Link
                      href={`/admin/servicios/${service.id}`}
                      className="font-medium text-text-primary hover:text-champagne-dark"
                    >
                      {service.name}
                    </Link>
                    {service.featured ? (
                      <Badge tone="warning" className="ml-2">
                        Destacado
                      </Badge>
                    ) : null}
                  </TableCell>
                  <TableCell className="text-text-secondary">{service.category}</TableCell>
                  <TableCell className="text-text-secondary">
                    {formatDuration(service.durationMinutes)}
                  </TableCell>
                  <TableCell className="text-text-secondary">
                    {service.priceVisible && service.price ? `$${service.price}` : '—'}
                  </TableCell>
                  <TableCell>
                    <Badge tone={service.active ? 'success' : 'neutral'}>
                      {service.active ? 'Activo' : 'Inactivo'}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <ServiceRowActions
                      serviceId={service.id}
                      active={service.active}
                      featured={service.featured}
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
