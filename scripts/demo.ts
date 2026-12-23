import { execFileSync, spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, writeFileSync } from 'node:fs';

import { config } from 'dotenv';
import { Client } from 'pg';

/**
 * Deja el panel andando con datos inventados, en un solo comando.
 *
 *   npm run demo
 *
 * Si no hay `.env` crea uno con claves al azar; si ya hay, no lo toca. La base
 * es la de docker-compose, salvo que la de DATABASE_URL ya esté respondiendo.
 */
const PORT = '3100';
const SITE = `http://localhost:${PORT}`;

const run = (command: string, args: string[]) =>
  execFileSync(command, args, { stdio: 'inherit', shell: process.platform === 'win32' });

if (!existsSync('.env')) {
  const password = randomBytes(16).toString('hex');
  writeFileSync(
    '.env',
    [
      'SWAN_POSTGRES_PORT=5435',
      `SWAN_POSTGRES_PASSWORD=${password}`,
      `DATABASE_URL=postgresql://swan:${password}@localhost:5435/swan_estetica`,
      `AUTH_SECRET=${randomBytes(32).toString('base64')}`,
      '',
    ].join('\n'),
  );
  console.log('Se creó .env con claves nuevas.');
}
config({ quiet: true });

async function databaseAnswers(): Promise<boolean> {
  const client = new Client({
    connectionString: process.env.DATABASE_URL,
    connectionTimeoutMillis: 2_000,
  });
  try {
    await client.connect();
    return true;
  } catch {
    return false;
  } finally {
    await client.end().catch(() => {});
  }
}

async function main() {
  const { hostname } = new URL(process.env.DATABASE_URL ?? '');
  if (!['localhost', '127.0.0.1'].includes(hostname)) {
    throw new Error(
      `DATABASE_URL apunta a "${hostname}". La demo sólo carga datos en una base local.`,
    );
  }

  if (!(await databaseAnswers())) run('docker', ['compose', 'up', '-d', '--wait']);
  run('npx', ['prisma', 'migrate', 'deploy']);
  for (const script of ['db:seed', 'db:seed:e2e', 'db:seed:huecos']) run('npm', ['run', script]);

  console.log(`\n  ${SITE}/admin/huecos\n  admin@swanestetica.dev / swan-admin-dev-2026\n`);
  spawn('npm', ['run', 'dev', '--', '--port', PORT], {
    stdio: 'inherit',
    shell: process.platform === 'win32',
    env: { ...process.env, AUTH_URL: SITE, NEXT_PUBLIC_SITE_URL: SITE },
  });
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
