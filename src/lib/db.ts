import { PrismaPg } from '@prisma/adapter-pg';

import { PrismaClient } from '@/generated/prisma/client';

/**
 * Singleton pattern required in Next.js dev — hot reload otherwise creates a
 * new PrismaClient (and a new connection pool) on every file change.
 */
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

function getConnectionString() {
  const value = process.env.DATABASE_URL;
  if (!value) return value;

  const url = new URL(value);
  const sslMode = url.searchParams.get('sslmode');

  // pg currently treats these modes as the stricter `verify-full`, but its
  // next major version will follow libpq's weaker semantics. Make the intended
  // hostname + certificate verification explicit and keep production logs
  // free of the deprecation/security warning emitted on every cold start.
  if (sslMode && ['prefer', 'require', 'verify-ca'].includes(sslMode)) {
    url.searchParams.set('sslmode', 'verify-full');
  }

  return url.toString();
}

const adapter = new PrismaPg({ connectionString: getConnectionString() });

export const db = globalForPrisma.prisma ?? new PrismaClient({ adapter });

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = db;
}
