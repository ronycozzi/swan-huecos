-- El índice único parcial original ("Appointment_active_slot_unique",
-- creado en la migración init) bloqueaba CUALQUIER segundo turno activo en
-- el mismo (professionalId, startsAt) — también para servicios grupales,
-- cuya capacidad > 1 quedaba anulada en la práctica: el motor y la UI
-- mostraban el slot como disponible, pero el INSERT del segundo cliente
-- fallaba con P2002 ("ese horario se acaba de ocupar").
--
-- Un índice parcial no puede consultar Service.mode (no admite JOIN), así
-- que se denormaliza el modo en la propia fila y el índice se limita a los
-- turnos individuales. La sobre-reserva grupal la previene la transacción
-- Serializable de createAppointment (re-chequea booked < capacity adentro).

-- AlterTable
ALTER TABLE "Appointment" ADD COLUMN "serviceMode" "ServiceMode" NOT NULL DEFAULT 'individual';

-- Backfill: filas existentes toman el modo actual de su servicio.
UPDATE "Appointment" a
SET "serviceMode" = s."mode"
FROM "Service" s
WHERE a."serviceId" = s."id";

-- Recrear el índice único parcial limitado a turnos individuales.
DROP INDEX "Appointment_active_slot_unique";

CREATE UNIQUE INDEX "Appointment_active_slot_unique"
  ON "Appointment" ("professionalId", "startsAt")
  WHERE "status" IN ('pending', 'confirmed') AND "serviceMode" = 'individual';
