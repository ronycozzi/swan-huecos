ALTER TABLE "Notification"
ADD COLUMN "attemptedAt" TIMESTAMP(3),
ADD COLUMN "lastError" TEXT;

CREATE INDEX "Notification_status_attemptedAt_idx"
ON "Notification"("status", "attemptedAt");
