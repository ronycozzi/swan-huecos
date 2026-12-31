import type { Metadata } from 'next';
import Link from 'next/link';

import { db } from '@/lib/db';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/input';
import { Button, buttonClasses } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
import { AppointmentRowActions } from '@/components/admin/appointment-row-actions';
import { AppointmentRescheduleTrigger } from '@/components/admin/appointment-reschedule-dialog';
import { ClientErasureButton } from '@/components/admin/client-erasure-button';
import { ClientWhatsAppButton } from '@/components/admin/client-whatsapp-button';
import {
  AgendaDayHeading,
  AgendaRow,
  groupByBusinessDay,
} from '@/components/admin/appointment-agenda';
import {
  AppointmentAddOns,
  AppointmentNotes,
  ClientName,
  ClientPhone,
} from '@/components/admin/appointment-details';
import { getAllProfessionalsAdmin } from '@/lib/queries/admin-catalog';
import {
  BUSINESS_TIME_ZONE,
  businessDateFromIsoDate,
  businessEndOfDay,
  businessIsoDate,
  businessMinutes,
  businessStartOfDay,
} from '@/lib/business-time';
import { minutesToTime } from '@/lib/availability/time';
import { requireAdmin } from '@/lib/auth/require-admin';
import { isValidIsoDate, lastSearchParam } from '@/lib/calendar-range';
import { isErasedClient } from '@/lib/client-erasure';
import { cn } from '@/lib/cn';
import { appointmentServiceName } from '@/lib/appointment-snapshot';
import { AppointmentStatus, type Prisma } from '@/generated/prisma/client';
import { appointmentStatusLabel } from '@/lib/appointment-status';
import { getLocalePreference } from '@/lib/i18n/locale';
import { getAdminMessages } from '@/lib/i18n/admin-messages';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const { text: t } = getAdminMessages(await getLocalePreference());
  return { title: t('Reservas', 'Appointments') };
}

const PAGE_SIZE = 20;

/** Ids fijos: el campo y su ayuda quedan en ramas distintas del formulario. */
const SEARCH_FIELD_ID = 'reservas-buscar';
const SEARCH_HINT_ID = 'reservas-buscar-ayuda';

type Vista = 'proximos' | 'pasados';

/** Lo que no es un estado del sistema se ignora, en vez de romper la consulta. */
function parseStatus(raw: string | undefined): AppointmentStatus | undefined {
  return Object.values(AppointmentStatus).find((status) => status === raw);
}

type ReservasPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

/**
 * Filtro por lo que la dueña tiene a mano cuando busca una reserva.
 *
 * El caso concreto: la web le muestra a la clienta su código y le arma un
 * WhatsApp que dice "Mi código es XXXXXX". Ese mensaje llega al teléfono del
 * salón, y hasta ahora el código no aparecía en ninguna pantalla del panel ni
 * había forma de buscar nada — la única opción era scrollear cien filas
 * mirando nombres.
 */
function searchWhere(query: string): Prisma.AppointmentWhereInput | undefined {
  const term = query.trim();
  if (!term) return undefined;
  return {
    OR: [
      { publicCode: { equals: term, mode: 'insensitive' } },
      { client: { firstName: { contains: term, mode: 'insensitive' } } },
      { client: { lastName: { contains: term, mode: 'insensitive' } } },
      // Sin los separadores: la dueña copia "+54 9 11 2233-4455" del WhatsApp
      // y en la base está normalizado.
      { client: { phone: { contains: term.replace(/[\s()-]/g, ''), mode: 'insensitive' } } },
    ],
  };
}

/**
 * Un turno cancelado desde el panel sigue necesitando que alguien se lo diga
 * a la clienta: no hay envío automático. Antes, al cancelar, la fila salía de
 * activa y se llevaba puesto el único botón que servía para avisarle.
 */
function isCancelled(status: string): boolean {
  return status === 'cancelled_by_staff' || status === 'cancelled_by_client';
}

export default async function AdminReservasPage({ searchParams }: ReservasPageProps) {
  await requireAdmin();
  const [params, locale] = await Promise.all([searchParams, getLocalePreference()]);
  const { text: t, dateLocale } = getAdminMessages(locale);
  const dateTimeFormatter = new Intl.DateTimeFormat(dateLocale, {
    timeZone: BUSINESS_TIME_ZONE,
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
  const query = lastSearchParam(params.q)?.slice(0, 80) ?? '';
  const vista: Vista = lastSearchParam(params.vista) === 'pasados' ? 'pasados' : 'proximos';

  const estado = parseStatus(lastSearchParam(params.estado));
  const diaParam = lastSearchParam(params.dia);
  const dia = isValidIsoDate(diaParam) ? diaParam : undefined;
  const pagina = Math.trunc(
    Math.min(999, Math.max(1, Number(lastSearchParam(params.pagina)) || 1)),
  );

  /**
   * El orden es por PROXIMIDAD del turno, no por fecha de reserva.
   *
   * Antes ordenaba por `createdAt` descendente, y antes de eso por `startsAt`
   * descendente — o sea, arriba de todo el turno más lejano en el futuro. Las
   * dos versiones dejaban lo que pasa mañana enterrado. Lo que la dueña
   * necesita ver primero es lo que le toca antes: hoy arriba, después mañana,
   * y dentro de cada día las horas en orden.
   *
   * Los turnos pasados no se mezclan con los próximos: son otra pregunta ("qué
   * pasó con") y tienen su propia pestaña, ahí sí del más reciente al más
   * viejo. Buscar recorre TODO, porque cuando se busca un código no se sabe de
   * antemano si el turno ya pasó.
   */
  const ahora = new Date();
  const desdeHoy = businessStartOfDay(ahora);
  // Un día elegido manda sobre la solapa: preguntar por el martes pasado desde
  // "Próximos" tiene que mostrar el martes pasado, no una lista vacía.
  const rango: Prisma.AppointmentWhereInput = dia
    ? {
        startsAt: {
          gte: businessDateFromIsoDate(dia),
          lte: businessEndOfDay(businessDateFromIsoDate(dia)),
        },
      }
    : query
      ? {}
      : vista === 'pasados'
        ? { startsAt: { lt: desdeHoy } }
        : { startsAt: { gte: desdeHoy } };

  const where: Prisma.AppointmentWhereInput = {
    ...rango,
    ...(estado ? { status: estado } : {}),
    ...searchWhere(query),
  };
  const orderBy: Prisma.AppointmentOrderByWithRelationInput =
    dia || (!query && vista === 'proximos') ? { startsAt: 'asc' } : { startsAt: 'desc' };

  const [appointments, professionals, total, pendientes] = await Promise.all([
    db.appointment.findMany({
      where,
      include: {
        service: true,
        professional: true,
        client: true,
        // The whole point of the estimate step. Booked add-ons were stored
        // and shown nowhere: the salon read the base service name, blocked
        // the base duration, and only found out what the client had actually
        // asked for when she arrived and said so.
        addOns: { orderBy: { createdAt: 'asc' } },
      },
      orderBy,
      skip: (pagina - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
    getAllProfessionalsAdmin(),
    db.appointment.count({ where }),
    db.appointment.count({ where: { status: 'pending', startsAt: { gte: desdeHoy } } }),
  ]);

  /**
   * Cuántos turnos tiene cada clienta EN TOTAL, no en esta pantalla.
   *
   * El borrado actúa sobre la persona y no sobre la fila, así que el diálogo
   * tiene que poder decir el número real: "se borran sus datos en sus 4
   * turnos". Una consulta agregada para toda la página, no una por fila.
   */
  const clientIds = [...new Set(appointments.map((appointment) => appointment.clientId))];
  const appointmentsByClient = new Map(
    (
      await db.appointment.groupBy({
        by: ['clientId'],
        where: { clientId: { in: clientIds } },
        _count: { _all: true },
      })
    ).map((row) => [row.clientId, row._count._all]),
  );

  const professionalOptions = professionals.map((p) => ({
    id: p.id,
    name: p.name,
    active: p.active,
    serviceIds: p.services.map((s) => s.serviceId),
  }));

  const todayIso = businessIsoDate(new Date());
  const dias = groupByBusinessDay(appointments);
  const paginas = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const hayFiltros = Boolean(query || estado || dia);

  /** La misma vista y los mismos filtros, en otra página. */
  function hrefPagina(numero: number): string {
    const next = new URLSearchParams();
    if (vista === 'pasados') next.set('vista', vista);
    if (query) next.set('q', query);
    if (estado) next.set('estado', estado);
    if (dia) next.set('dia', dia);
    if (numero > 1) next.set('pagina', String(numero));
    return next.size > 0 ? `/admin/reservas?${next}` : '/admin/reservas';
  }

  return (
    <div>
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
        <h1 className="font-display text-2xl font-medium text-text-primary">
          {t('Reservas', 'Appointments')}
        </h1>
        {pendientes > 0 && !query ? (
          <p className="font-mono text-[0.6875rem] uppercase tracking-[0.14em] text-warning">
            {pendientes === 1
              ? t('1 turno espera confirmación', '1 appointment is awaiting confirmation')
              : t(
                  `${pendientes} turnos esperan confirmación`,
                  `${pendientes} appointments are awaiting confirmation`,
                )}
          </p>
        ) : null}
      </div>

      <p className="mt-1 max-w-[70ch] text-sm leading-relaxed text-text-secondary">
        {query
          ? t(
              `${total} ${total === 1 ? 'coincidencia' : 'coincidencias'} para “${query}”, de la más reciente a la más vieja.`,
              `${total} ${total === 1 ? 'match' : 'matches'} for “${query}”, newest first.`,
            )
          : dia
            ? t('Los turnos del día elegido.', 'Appointments on the chosen day.')
            : vista === 'proximos'
              ? t(
                  'Lo que viene, del turno más cercano al más lejano.',
                  'What is coming up, from the nearest appointment to the farthest.',
                )
              : t(
                  'Lo que ya pasó, del más reciente al más viejo.',
                  'What has already happened, newest first.',
                )}
      </p>

      {/* Formulario GET a secas: funciona sin JavaScript, deja la búsqueda en
          la URL (compartible, recargable) y no arrastra un componente cliente
          más a una pantalla que ya monta bastantes. */}
      {/* La ayuda del código sale del `hint` del campo y vive debajo de toda
          la fila: dentro del campo empujaba el borde inferior del bloque y el
          botón "Buscar", alineado a ese borde, quedaba un renglón más abajo
          que el input. Sigue atada al campo por `aria-describedby`. */}
      <form method="get" className="mt-5">
        <div className="flex flex-wrap items-end gap-3">
          <div className="min-w-0 flex-1 basis-56 sm:max-w-xs">
            <Input
              id={SEARCH_FIELD_ID}
              aria-describedby={SEARCH_HINT_ID}
              label={t('Buscar', 'Search')}
              name="q"
              type="search"
              defaultValue={query}
              maxLength={80}
              placeholder={t('Código, nombre o teléfono', 'Code, name, or phone')}
            />
          </div>
          <Select
            label={t('Estado', 'Status')}
            name="estado"
            defaultValue={estado ?? ''}
            className="min-w-40"
          >
            <option value="">{t('Todos', 'All')}</option>
            {Object.values(AppointmentStatus).map((status) => (
              <option key={status} value={status}>
                {appointmentStatusLabel(status, locale)}
              </option>
            ))}
          </Select>
          <Input label={t('Día', 'Day')} name="dia" type="date" defaultValue={dia ?? ''} />
          {/* La vista viaja con la búsqueda para no perderla al buscar. */}
          {vista === 'pasados' ? <input type="hidden" name="vista" value="pasados" /> : null}
          <Button variant="secondary" size="sm">
            {t('Buscar', 'Search')}
          </Button>
          {hayFiltros ? (
            <a
              href="/admin/reservas"
              className="py-2 text-xs text-text-secondary underline decoration-dotted underline-offset-4 transition-colors hover:text-text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-champagne-dark"
            >
              {t('Limpiar', 'Clear')}
            </a>
          ) : null}
        </div>
        <p id={SEARCH_HINT_ID} className="mt-2 text-xs text-text-secondary">
          {t(
            'El código es el que la clienta recibe al reservar.',
            'The code is what the client receives when booking.',
          )}
        </p>
      </form>

      {/* Solapas, no llamados a la acción: anclas planas. `Button
          variant="ghost"` es en este sistema un enlace de avance —dibuja una
          flecha y su propio subrayado animado— y con dos al lado la barra
          parecía "Próximos → Pasados →", como si fueran dos pasos de un flujo
          en vez de dos vistas alternativas de lo mismo. */}
      {query || dia ? null : (
        <nav
          aria-label={t('Qué reservas ver', 'Which appointments to view')}
          className="mt-5 flex items-center gap-6 border-b border-border"
        >
          {(
            [
              ['proximos', t('Próximos', 'Upcoming')],
              ['pasados', t('Pasados', 'Past')],
            ] as const
          ).map(([value, label]) => {
            const activa = vista === value;
            return (
              <a
                key={value}
                href={value === 'proximos' ? '/admin/reservas' : `/admin/reservas?vista=${value}`}
                aria-current={activa ? 'page' : undefined}
                className={cn(
                  '-mb-px border-b-2 pb-2.5 font-mono text-[0.6875rem] uppercase tracking-[0.16em] transition-colors',
                  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-champagne-dark',
                  activa
                    ? 'border-champagne-dark font-semibold text-text-primary'
                    : 'border-transparent text-text-secondary hover:text-text-primary',
                )}
              >
                {label}
              </a>
            );
          })}
        </nav>
      )}

      <div className="mt-6">
        {appointments.length === 0 ? (
          <div className="border border-border bg-surface-solid">
            <EmptyState
              title={
                hayFiltros
                  ? t('Ninguna reserva coincide', 'No appointments match')
                  : vista === 'pasados'
                    ? t('Todavía no hay turnos pasados', 'There are no past appointments yet')
                    : t('No hay turnos por delante', 'There are no upcoming appointments')
              }
              description={
                estado || dia
                  ? t(
                      'Probá con otro estado u otro día, o limpiá los filtros.',
                      'Try another status or day, or clear the filters.',
                    )
                  : query
                    ? t(
                        'Probá con el código completo, sólo el apellido, o los últimos dígitos del teléfono.',
                        'Try the full code, only the last name, or the last digits of the phone number.',
                      )
                    : vista === 'pasados'
                      ? t(
                          'Acá van a quedar los turnos una vez que pase su fecha.',
                          'Appointments will appear here after their date has passed.',
                        )
                      : t(
                          'Cuando una clienta reserve desde la landing, va a aparecer acá. También podés cargar un turno a mano desde el Calendario.',
                          'When a client books from the website, it will appear here. You can also add an appointment manually from the Calendar.',
                        )
              }
            />
          </div>
        ) : (
          <div className="border border-border bg-surface-solid">
            {dias.map(({ isoDate, items }) => (
              <section key={isoDate}>
                <AgendaDayHeading
                  isoDate={isoDate}
                  count={items.length}
                  todayIso={todayIso}
                  locale={locale}
                />
                <ul className="divide-y divide-border">
                  {items.map((appointment) => {
                    const isActive =
                      appointment.status === 'pending' || appointment.status === 'confirmed';
                    const serviceName = appointmentServiceName(appointment);
                    const contact = {
                      phone: appointment.client.phone,
                      clientFirstName: appointment.client.firstName,
                      serviceName,
                      dateTimeLabel: dateTimeFormatter.format(appointment.startsAt),
                    };

                    return (
                      <AgendaRow
                        key={appointment.id}
                        startsAt={appointment.startsAt}
                        endsAt={appointment.endsAt}
                        serviceName={serviceName}
                        status={appointment.status}
                        professionalName={appointment.professional.name}
                        clientSlot={<ClientName client={appointment.client} />}
                        publicCode={appointment.publicCode}
                        locale={locale}
                        footer={
                          isErasedClient(appointment.client.phone) ? null : (
                            <ClientErasureButton
                              clientId={appointment.clientId}
                              clientName={`${appointment.client.firstName} ${appointment.client.lastName}`.trim()}
                              appointmentCount={appointmentsByClient.get(appointment.clientId) ?? 1}
                            />
                          )
                        }
                      >
                        <AppointmentAddOns addOns={appointment.addOns} />
                        <ClientPhone phone={appointment.client.phone} />
                        <AppointmentNotes notes={appointment.notes} locale={locale} />

                        {isActive || isCancelled(appointment.status) ? (
                          <div className="-ml-2 mt-2.5 flex flex-wrap items-center gap-x-2 gap-y-1.5">
                            {isActive ? (
                              <>
                                <AppointmentRowActions
                                  appointmentId={appointment.id}
                                  status={appointment.status as 'pending' | 'confirmed'}
                                  hasStarted={appointment.startsAt <= ahora}
                                  contact={contact}
                                />
                                <AppointmentRescheduleTrigger
                                  appointmentId={appointment.id}
                                  currentProfessionalId={appointment.professionalId}
                                  serviceId={appointment.serviceId}
                                  professionals={professionalOptions}
                                  currentLabel={contact.dateTimeLabel}
                                  currentIsoDate={businessIsoDate(appointment.startsAt)}
                                  currentTime={minutesToTime(businessMinutes(appointment.startsAt))}
                                />
                              </>
                            ) : (
                              <ClientWhatsAppButton intent="cancelled" contact={contact} />
                            )}
                          </div>
                        ) : null}
                      </AgendaRow>
                    );
                  })}
                </ul>
              </section>
            ))}

            {paginas > 1 ? (
              <nav
                aria-label={t('Páginas de reservas', 'Appointment pages')}
                className="flex items-center justify-between gap-3 border-t border-border px-4 py-3 sm:px-5"
              >
                {pagina > 1 ? (
                  <Link href={hrefPagina(pagina - 1)} className={buttonClasses({ size: 'sm' })}>
                    {t('Anterior', 'Previous')}
                  </Link>
                ) : (
                  <span />
                )}
                <p className="text-sm tabular-nums text-text-secondary">
                  {t(`Página ${pagina} de ${paginas}`, `Page ${pagina} of ${paginas}`)}
                </p>
                {pagina < paginas ? (
                  <Link href={hrefPagina(pagina + 1)} className={buttonClasses({ size: 'sm' })}>
                    {t('Siguiente', 'Next')}
                  </Link>
                ) : (
                  <span />
                )}
              </nav>
            ) : null}
          </div>
        )}
      </div>

      <p className="mt-4 text-xs leading-relaxed text-text-secondary">
        <span className="font-semibold">{t('Pendiente', 'Pending')}</span>{' '}
        {t(
          '= la clienta reservó y falta que vos lo confirmes.',
          '= the client booked and you still need to confirm it.',
        )}{' '}
        <span className="font-semibold">{t('Confirmado', 'Confirmed')}</span>{' '}
        {t('= ya está cerrado con ella.', '= it is already confirmed with the client.')}
      </p>
    </div>
  );
}
