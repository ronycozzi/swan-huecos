-- AlterTable
ALTER TABLE "Professional" ADD COLUMN "specialty" TEXT;
ALTER TABLE "Professional" ADD COLUMN "visibleOnLanding" BOOLEAN NOT NULL DEFAULT true;
