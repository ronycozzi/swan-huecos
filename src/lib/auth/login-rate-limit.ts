import { subjectNamespace } from '@/lib/rate-limit';

/**
 * Login throttle, in one place.
 *
 * `auth.ts` consumes the attempts and `login/actions.ts` peeks at the same
 * key to tell the operator a lockout apart from a wrong password. Two copies
 * of "5" and "15 minutes" would drift, and the drift would show up as a
 * message promising a wait that doesn't match the real one.
 */
export const LOGIN_RATE_LIMIT = {
  attempts: 5,
  windowMinutes: 15,
  get windowMs() {
    return this.windowMinutes * 60_000;
  },
  /**
   * Techo de emails distintos que una misma IP puede probar por ventana.
   *
   * El cubo por email frena a quien insiste con UNA cuenta; no frena a quien
   * prueba mil. Y como el tope de claves por namespace hacía que al llenarse
   * se denegara todo, ese mismo "probar mil" era además la forma de dejar a
   * la dueña afuera. Con el namespace partido por IP (ver `namespaceFor`),
   * llenarlo sólo se castiga a sí mismo: pasado este número, esa IP no puede
   * estrenar más emails hasta que venza la ventana.
   */
  maxEmailsPerIp: 40,
} as const;

/**
 * Namespace del cubo de login, uno por IP.
 *
 * Va acá y no repetido en `auth.ts` y en `login/actions.ts`: si las dos
 * puntas no calculan exactamente el mismo namespace, la que cuenta y la que
 * consulta miran cubos distintos y el aviso de "demasiados intentos" deja de
 * corresponderse con la realidad.
 */
export function loginNamespaceFor(ip: string): string {
  return subjectNamespace('login', ip);
}
