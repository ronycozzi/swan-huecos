-- Invalidate already-issued JWTs after a password reset/change by comparing
-- the token's version with the authoritative user row on every protected read
-- and mutation.
ALTER TABLE "User" ADD COLUMN "sessionVersion" INTEGER NOT NULL DEFAULT 0;
