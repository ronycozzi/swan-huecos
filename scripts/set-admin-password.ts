import 'dotenv/config';

import bcrypt from 'bcryptjs';
import { randomBytes } from 'node:crypto';
import { PrismaPg } from '@prisma/adapter-pg';

import { PrismaClient } from '../src/generated/prisma/client';
import { BCRYPT_COST } from '../src/lib/validation/password';

/**
 * Creates an admin account, or resets an existing one's password.
 *
 * This exists because there was no way to get a usable admin into a fresh
 * deploy. `prisma/seed.ts` was the only writer of `User`, it is blocked in
 * production on purpose (it plants a published password), and its upsert
 * uses `update: {}` — so it can't reset anything either. The result was a
 * production database with either no admin at all, or the demo one whose
 * password is in the README.
 *
 * Day-to-day password changes belong in /admin/cuenta. This is the
 * bootstrap and the recovery path: the case where nobody can log in yet, or
 * anymore.
 *
 *   npm run admin:password -- --email=vos@dominio.com
 *   npm run admin:password -- --email=vos@dominio.com --password='una frase larga'
 *   npm run admin:password -- --email=vos@dominio.com --name='Nombre Apellido'
 *
 * With no --password it generates one and prints it once. Prefer that:
 * a password passed as an argument ends up in the shell history and in the
 * process list, where any other user on the machine can read it.
 */
const MIN_PASSWORD_LENGTH = 10;
const MAX_PASSWORD_BYTES = 72;

function readFlag(name: string): string | undefined {
  const prefix = `--${name}=`;
  const match = process.argv.find((arg) => arg.startsWith(prefix));
  return match?.slice(prefix.length);
}

/**
 * base64url of 18 random bytes — 144 bits, comfortably past anything
 * brute-forceable, and safe to paste into any field without quoting
 * surprises.
 */
function generatePassword(): string {
  return randomBytes(18).toString('base64url');
}

async function main() {
  const emailRaw = readFlag('email');
  if (!emailRaw) {
    throw new Error(
      'Falta --email. Ejemplo: npm run admin:password -- --email=vos@dominio.com',
    );
  }
  // Normalized the same way auth.ts normalizes it at login. Without this,
  // creating "Vos@Dominio.com" here and typing "vos@dominio.com" at the
  // login form looks up two different rows in Postgres — the account would
  // exist and still be unusable.
  const email = emailRaw.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error(`"${emailRaw}" no parece un email válido.`);
  }

  const provided = readFlag('password');
  const generated = provided ? null : generatePassword();
  const password = provided ?? generated!;

  if (password.length < MIN_PASSWORD_LENGTH) {
    throw new Error(`La contraseña tiene que tener al menos ${MIN_PASSWORD_LENGTH} caracteres.`);
  }
  if (Buffer.byteLength(password, 'utf8') > MAX_PASSWORD_BYTES) {
    // bcrypt truncates silently at 72 bytes; without this the account would
    // be created with a password that only partly matters.
    throw new Error('La contraseña es demasiado larga (máximo 72 bytes).');
  }

  const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
  const db = new PrismaClient({ adapter });

  try {
    const passwordHash = await bcrypt.hash(password, BCRYPT_COST);
    const existing = await db.user.findUnique({ where: { email } });

    const user = await db.user.upsert({
      where: { email },
      // Also re-activates and re-promotes: this is the recovery path, and a
      // deactivated or `staff`-role row would leave the operator locked out
      // in a way the message below would wrongly call success.
      // Recovery must revoke every browser that still holds an older token.
      update: { passwordHash, role: 'admin', active: true, sessionVersion: { increment: 1 } },
      create: {
        email,
        passwordHash,
        name: readFlag('name') ?? email.split('@')[0],
        role: 'admin',
        active: true,
      },
    });

    console.log(`\n${existing ? 'Cuenta actualizada' : 'Cuenta creada'}: ${user.email} (admin)`);
    if (generated) {
      console.log(`Contraseña generada: ${generated}`);
      console.log('Se muestra una sola vez. Guardala ahora — no queda en ningún lado en claro.');
    } else {
      console.log('Contraseña actualizada con el valor pasado por --password.');
    }
    console.log('Entrá en /admin/login y cambiala desde /admin/cuenta cuando quieras.\n');
  } finally {
    await db.$disconnect();
  }
}

main().catch((error) => {
  console.error(`\n${error instanceof Error ? error.message : String(error)}\n`);
  process.exit(1);
});
