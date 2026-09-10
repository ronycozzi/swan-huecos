-- El dashboard admin (src/lib/queries/admin-dashboard.ts) cuenta los turnos
-- creados hoy y los cancelados hoy en cada carga, filtrando por createdAt y
-- cancelledAt — sin índice era un seq scan de toda la tabla Appointment, que
-- crece varios miles de filas por año.

CREATE INDEX "Appointment_createdAt_idx" ON "Appointment" ("createdAt");
CREATE INDEX "Appointment_cancelledAt_idx" ON "Appointment" ("cancelledAt");
