-- CreateEnum
CREATE TYPE "WaitlistWindow" AS ENUM ('any', 'morning', 'afternoon');

-- CreateEnum
CREATE TYPE "WaitlistStatus" AS ENUM ('waiting', 'assigned', 'removed');

-- AlterTable
ALTER TABLE "Appointment" ADD COLUMN     "recoveredFromId" TEXT;

-- CreateTable
CREATE TABLE "WaitlistEntry" (
    "id" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "serviceId" TEXT NOT NULL,
    "window" "WaitlistWindow" NOT NULL DEFAULT 'any',
    "status" "WaitlistStatus" NOT NULL DEFAULT 'waiting',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "resolvedAt" TIMESTAMP(3),

    CONSTRAINT "WaitlistEntry_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "WaitlistEntry_status_createdAt_idx" ON "WaitlistEntry"("status", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "Appointment_recoveredFromId_key" ON "Appointment"("recoveredFromId");

-- AddForeignKey
ALTER TABLE "WaitlistEntry" ADD CONSTRAINT "WaitlistEntry_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WaitlistEntry" ADD CONSTRAINT "WaitlistEntry_serviceId_fkey" FOREIGN KEY ("serviceId") REFERENCES "Service"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Appointment" ADD CONSTRAINT "Appointment_recoveredFromId_fkey" FOREIGN KEY ("recoveredFromId") REFERENCES "Appointment"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- Índice único PARCIAL, a mano porque Prisma no los expresa: la misma persona
-- no puede estar esperando dos veces el mismo servicio.
CREATE UNIQUE INDEX "WaitlistEntry_waiting_once_key"
ON "WaitlistEntry" ("clientId", "serviceId")
WHERE "status" = 'waiting';
