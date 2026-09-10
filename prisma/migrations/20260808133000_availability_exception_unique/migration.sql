-- createException solo tenía un chequeo findFirst-then-create (sin
-- transacción ni constraint) para garantizar una única excepción por
-- (professionalId, date) — un doble click o dos sesiones concurrentes
-- podían insertar dos filas contradictorias para el mismo día (una
-- "cerrado", otra "abierto 10-14"), y computeDaySlots resolvía con un
-- findFirst no determinístico. Un @@unique simple no alcanza: Postgres
-- trata los NULL como distintos entre sí, así que las excepciones de
-- negocio (professionalId IS NULL) no quedarían cubiertas. Dos índices
-- únicos parciales cubren ambos casos, como Appointment_active_slot_unique.

-- Dedupe previo: si la race ya produjo duplicados, conservar la fila más
-- reciente (la última intención del admin) por grupo, incluyendo el grupo
-- de excepciones de negocio (IS NOT DISTINCT FROM aparea NULL con NULL).
DELETE FROM "AvailabilityException" a
USING "AvailabilityException" b
WHERE a."professionalId" IS NOT DISTINCT FROM b."professionalId"
  AND a."date" = b."date"
  AND (a."createdAt" < b."createdAt" OR (a."createdAt" = b."createdAt" AND a."id" < b."id"));

CREATE UNIQUE INDEX "AvailabilityException_professional_date_unique"
  ON "AvailabilityException" ("professionalId", "date")
  WHERE "professionalId" IS NOT NULL;

CREATE UNIQUE INDEX "AvailabilityException_business_date_unique"
  ON "AvailabilityException" ("date")
  WHERE "professionalId" IS NULL;
