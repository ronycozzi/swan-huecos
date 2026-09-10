-- La query "turno en curso" del dashboard (src/lib/queries/admin-dashboard.ts,
-- findFirst con startsAt <= ahora AND endsAt > ahora AND status activo,
-- ordenada por startsAt ASC) corre en cada carga del panel. Con solo
-- Appointment_startsAt_idx, el planner recorre el índice desde el turno más
-- ANTIGUO hacia adelante evaluando endsAt fila por fila — y el único turno
-- realmente en curso está al final de ese recorrido, así que el caso común
-- lee casi todo el índice, y el caso "no hay nada en curso" (la mayor parte
-- del día) lo lee entero para no devolver nada. Con status como columna
-- líder el recorrido queda acotado a los turnos activos, que son una
-- fracción decreciente de la tabla a medida que los viejos pasan a
-- completed/cancelled_*/no_show.

CREATE INDEX "Appointment_status_startsAt_idx" ON "Appointment" ("status", "startsAt");
