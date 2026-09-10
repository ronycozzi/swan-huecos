-- Preserve the commercial facts of newly-created appointments. Existing
-- rows intentionally stay NULL: current catalog values cannot truthfully
-- reconstruct the name, duration or amount that was agreed historically.
ALTER TABLE "Appointment"
  ADD COLUMN "serviceNameSnapshot" TEXT,
  ADD COLUMN "servicePriceSnapshot" DECIMAL(10,2),
  ADD COLUMN "servicePriceVisibleSnapshot" BOOLEAN,
  ADD COLUMN "serviceDurationMinutesSnapshot" INTEGER;
