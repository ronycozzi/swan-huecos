import { afterEach, describe, expect, it, vi } from 'vitest';

import { db } from '@/lib/db';
import { clearRateLimit, isRateLimited, rateLimit, subjectNamespace } from '@/lib/rate-limit';
import { LOGIN_RATE_LIMIT, loginNamespaceFor } from '@/lib/auth/login-rate-limit';

/**
 * El limitador es estado COMPARTIDO en Postgres, no un Map de proceso: en
 * Vercel un Map se pierde entre requests y existe por duplicado en cada
 * worker. Por eso estos tests corren contra la base de desarrollo real, como
 * el resto de la suite.
 */
const namespaces = new Set<string>();

function namespace(label: string): string {
  const value = `${label}-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  namespaces.add(value);
  return value;
}

afterEach(async () => {
  // Incluye los namespaces `-ns` explícitos que arman los tests de cupo.
  const todos = [...namespaces].flatMap((value) => [value, `${value}-ns`]);
  await db.rateLimitBucket.deleteMany({ where: { namespace: { in: todos } } });
  namespaces.clear();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('shared rateLimit', () => {
  it('allows exactly the configured number of concurrent calls', async () => {
    // Doce llamadas EN PARALELO contra un límite de 5. Es la prueba de que la
    // secuencia leer/contar/escribir es atómica: sin eso, varias leen el mismo
    // contador y todas se creen la quinta.
    const run = namespace('exact');
    const results = await Promise.all(
      Array.from({ length: 12 }, () => rateLimit(`${run}:same-client`, 5, 60_000)),
    );

    expect(results.filter(Boolean)).toHaveLength(5);
    expect(results.filter((allowed) => !allowed)).toHaveLength(7);
  });

  it('tracks distinct subjects independently', async () => {
    const run = namespace('subjects');
    expect(await rateLimit(`${run}:a`, 1, 60_000)).toBe(true);
    expect(await rateLimit(`${run}:a`, 1, 60_000)).toBe(false);
    // Otra persona, mismo limitador: no arrastra el bloqueo de la anterior.
    expect(await rateLimit(`${run}:b`, 1, 60_000)).toBe(true);
  });

  it('releases the subject once the window elapses', async () => {
    const run = namespace('ventana');
    const windowMs = 1200;

    await rateLimit(`${run}:client`, 1, windowMs);
    expect(await rateLimit(`${run}:client`, 1, windowMs)).toBe(false);

    await new Promise((resolve) => setTimeout(resolve, windowMs + 100));
    expect(await rateLimit(`${run}:client`, 1, windowMs)).toBe(true);
  });

  it('clears a subject after a successful operation', async () => {
    // Lo que hace auth.ts tras un login válido: haber acertado la contraseña
    // prueba que sos vos, así que los intentos fallidos previos no cuentan.
    const run = namespace('clear');
    const subject = `${run}:client`;
    expect(await rateLimit(subject, 1, 60_000)).toBe(true);
    expect(await rateLimit(subject, 1, 60_000)).toBe(false);

    await clearRateLimit(subject);
    expect(await rateLimit(subject, 1, 60_000)).toBe(true);
  });

  it('peeks at the shared state without consuming an attempt', async () => {
    // `isRateLimited` existe para que la pantalla de login pueda decir
    // "demasiados intentos" en vez de "contraseña incorrecta". Si consumiera
    // un intento, mirar el cartel te acercaría al bloqueo.
    const run = namespace('peek');
    const subject = `${run}:client`;
    expect(await rateLimit(subject, 2, 60_000)).toBe(true);

    expect(await isRateLimited(subject, 2)).toBe(false);
    expect(await isRateLimited(subject, 2)).toBe(false);

    expect(await rateLimit(subject, 2, 60_000)).toBe(true);
    expect(await isRateLimited(subject, 2)).toBe(true);
  });

  it('forgets expired fallback keys before a login preflight checks the namespace cap', async () => {
    // This deliberately makes PostgreSQL unavailable. `loginAction` calls
    // isRateLimited before authorize() consumes an attempt; unless the peek
    // prunes expired fallback rows, a saturated namespace stays locked until
    // the process restarts even after its 15-minute window elapsed.
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-08-26T12:00:00Z'));
    vi.spyOn(db, '$transaction').mockRejectedValue(new Error('database unavailable'));
    vi.spyOn(console, 'error').mockImplementation(() => {});

    const run = namespace('fallback-expiry');
    const ns = `${run}-ns`;
    for (let i = 0; i < 3; i += 1) {
      expect(await rateLimit(`${run}:${i}`, 5, 100, { maxKeys: 3, namespace: ns })).toBe(true);
    }
    expect(await isRateLimited(`${run}:new`, 5, { maxKeys: 3, namespace: ns })).toBe(true);

    vi.advanceTimersByTime(101);

    expect(await isRateLimited(`${run}:new`, 5, { maxKeys: 3, namespace: ns })).toBe(false);
    expect(await rateLimit(`${run}:new`, 5, 100, { maxKeys: 3, namespace: ns })).toBe(true);
  });

  it('fails closed when a namespace reaches its live-key cap', async () => {
    const run = namespace('saturation');
    const ns = `${run}-ns`;
    for (let i = 0; i < 5; i += 1) {
      expect(await rateLimit(`${run}:${i}`, 10, 60_000, { maxKeys: 5, namespace: ns })).toBe(true);
    }

    expect(await rateLimit(`${run}:new`, 10, 60_000, { maxKeys: 5, namespace: ns })).toBe(false);
    expect(await isRateLimited(`${run}:new`, 10, { maxKeys: 5, namespace: ns })).toBe(true);
  });

  it('keeps an existing lockout when new subjects saturate the namespace', async () => {
    // Llenar el namespace no puede ser la forma de zafar del propio bloqueo:
    // si al llenarse se desalojaran cubos vivos, cualquiera reiniciaría su
    // contador inundando con claves nuevas.
    const run = namespace('lockout');
    const ns = `${run}-ns`;
    const victim = `${run}:victim`;
    for (let i = 0; i < 2; i += 1) {
      expect(await rateLimit(victim, 2, 60_000, { maxKeys: 5, namespace: ns })).toBe(true);
    }
    expect(await rateLimit(victim, 2, 60_000, { maxKeys: 5, namespace: ns })).toBe(false);

    for (let i = 0; i < 4; i += 1) {
      await rateLimit(`${run}:flood-${i}`, 2, 60_000, { maxKeys: 5, namespace: ns });
    }

    expect(await rateLimit(victim, 2, 60_000, { maxKeys: 5, namespace: ns })).toBe(false);
  });

  it('usa Postgres de verdad, no la red de emergencia en memoria', async () => {
    // Sin esto la suite entera podía pasar en verde con el limitador caído:
    // `rateLimit` atrapa el fallo de base, loguea una vez por namespace y
    // sigue con un Map de proceso — que en producción no comparte nada entre
    // instancias, o sea que el límite deja de existir sin que nadie se entere.
    const errores = vi.spyOn(console, 'error').mockImplementation(() => {});
    const run = namespace('postgres');
    const subject = `${run}:client`;

    expect(await rateLimit(subject, 3, 60_000)).toBe(true);

    const fila = await db.rateLimitBucket.findFirst({ where: { namespace: run } });
    expect(fila).not.toBeNull();
    expect(fila?.count).toBe(1);
    expect(
      errores.mock.calls.some((args) => String(args[0]).includes('[rate-limit] PostgreSQL')),
    ).toBe(false);
  });
});

/**
 * El tope de claves por namespace es lo que acota el crecimiento de la tabla,
 * pero al llenarse deniega CUALQUIER clave nueva. Mientras todas las claves de
 * login compartieron el namespace `login`, eso era un bloqueo del panel a
 * pedido: mandabas intentos con emails inventados hasta llenarlo y la dueña se
 * quedaba afuera con el cartel "Demasiados intentos fallidos", sin forma de
 * recuperarse desde la app. El namespace por IP hace que llenarlo sólo se
 * castigue a sí mismo.
 */
describe('el login no se puede bloquear desde otra IP', () => {
  const atacante = '203.0.113.7';
  const duenia = '181.45.20.3';

  afterEach(async () => {
    await db.rateLimitBucket.deleteMany({
      where: { namespace: { in: [loginNamespaceFor(atacante), loginNamespaceFor(duenia)] } },
    });
  });

  async function intentoDeLogin(ip: string, email: string) {
    return rateLimit(`login:${ip}:${email}`, LOGIN_RATE_LIMIT.attempts, LOGIN_RATE_LIMIT.windowMs, {
      namespace: loginNamespaceFor(ip),
      maxKeys: LOGIN_RATE_LIMIT.maxEmailsPerIp,
    });
  }

  it('deja entrar a la dueña después de que un atacante satura su propio namespace', async () => {
    // Muchos más emails distintos que el tope, todos desde una sola IP.
    for (let i = 0; i < LOGIN_RATE_LIMIT.maxEmailsPerIp + 10; i += 1) {
      await intentoDeLogin(atacante, `inventado-${i}@ejemplo.com`);
    }

    // El atacante sí queda frenado: no puede estrenar más emails.
    expect(await intentoDeLogin(atacante, 'uno-mas@ejemplo.com')).toBe(false);

    // Y la dueña, desde su propia IP, entra sin enterarse de nada.
    expect(await intentoDeLogin(duenia, 'admin@swanestetica.dev')).toBe(true);
    expect(
      await isRateLimited(`login:${duenia}:admin@swanestetica.dev`, LOGIN_RATE_LIMIT.attempts, {
        namespace: loginNamespaceFor(duenia),
        maxKeys: LOGIN_RATE_LIMIT.maxEmailsPerIp,
      }),
    ).toBe(false);
  });

  it('sigue contando los intentos por email dentro de una misma IP', async () => {
    const email = 'admin@swanestetica.dev';
    for (let i = 0; i < LOGIN_RATE_LIMIT.attempts; i += 1) {
      expect(await intentoDeLogin(duenia, email)).toBe(true);
    }
    expect(await intentoDeLogin(duenia, email)).toBe(false);

    // Y un login exitoso limpia el cubo, que es lo que hace auth.ts.
    await clearRateLimit(`login:${duenia}:${email}`, { namespace: loginNamespaceFor(duenia) });
    expect(await intentoDeLogin(duenia, email)).toBe(true);
  });
});

/**
 * La misma forma del bloqueo anterior, movida al flujo público: mientras el
 * namespace salía del prefijo (`slots`), el cupo era un recurso compartido con
 * desconocidos. Bastaban 2000 IPs distintas en una ventana de 60 segundos para
 * que la web dejara de mostrarle horarios a toda visitante nueva, mientras las
 * repetidas seguían entrando. En el link de la bio de Instagram, "no hay
 * horarios" es el peor modo de falla posible.
 */
describe('el flujo público no se puede dejar sin horarios llenando un cupo ajeno', () => {
  // IPs distintas en cada corrida: la PK de RateLimitBucket es `keyHash`
  // sola, o sea que una fila creada bajo OTRO namespace (por ejemplo, por una
  // corrida anterior con el bug puesto) se sigue encontrando por keyHash y le
  // tapa el cupo al namespace nuevo. En producción se cura solo cuando vence
  // la ventana; acá conviene no depender de eso.
  const sufijoDeCorrida = Math.floor(Math.random() * 250) + 1;
  const atacante = `198.51.100.${sufijoDeCorrida}`;
  const visitante = `190.2.40.${sufijoDeCorrida}`;
  const namespacesUsados = [
    subjectNamespace('slots', atacante),
    subjectNamespace('slots', visitante),
  ];

  afterEach(async () => {
    await db.rateLimitBucket.deleteMany({ where: { namespace: { in: namespacesUsados } } });
  });

  function pedirHorarios(ip: string, sufijo = '') {
    // Mismos argumentos que `getAvailableSlots` en booking.ts.
    return rateLimit(`slots:${ip}${sufijo}`, 60, 60_000, {
      namespace: subjectNamespace('slots', ip),
      maxKeys: 5,
    });
  }

  it('una IP que satura su propio cupo no afecta a las demás', async () => {
    for (let i = 0; i < 6; i += 1) await pedirHorarios(atacante, `:${i}`);
    expect(await pedirHorarios(atacante, ':otra-mas')).toBe(false);

    // Y una visitante que llega por primera vez ve horarios igual.
    expect(await pedirHorarios(visitante)).toBe(true);
  });

  it('cada sujeto cae en un namespace propio', () => {
    expect(subjectNamespace('slots', atacante)).not.toBe(subjectNamespace('slots', visitante));
    // Y el mismo sujeto en limitadores distintos tampoco se mezcla.
    expect(subjectNamespace('slots', atacante)).not.toBe(subjectNamespace('hold', atacante));
  });

  it('un IPv6 no desborda ni colisiona con otro del mismo prefijo', () => {
    const a = subjectNamespace('slots', '2001:db8:85a3::8a2e:370:7334');
    const b = subjectNamespace('slots', '2001:db8:85a3::8a2e:370:9999');
    expect(a).not.toBe(b);
    // La columna es VarChar(64): el hash lo mantiene acotado pase lo que pase.
    expect(a.length).toBeLessThanOrEqual(64);
    // Y no puede traer el separador con el que se derivan las claves.
    expect(a).not.toContain(':');
  });
});
