/**
 * Password rules, in a plain module rather than next to the action that
 * enforces them.
 *
 * A `'use server'` file may only export async functions — exporting a
 * constant from one type-checks fine and then fails at compile time with
 * "Only async functions are allowed to be exported in a 'use server' file".
 * The form needs the minimum for its `minLength` attribute, so the value
 * has to live somewhere both sides can import.
 */

/**
 * Length only, no composition rules: requiring a symbol pushes people
 * toward `Password1!`, which is weaker than a long phrase.
 */
/**
 * Coste de bcrypt, en un solo lugar.
 *
 * El hash señuelo de `auth.ts` existe para que "ese email no existe" tarde lo
 * mismo que "contraseña incorrecta". Estaba en 10 mientras todos los hashes
 * reales se generan con 12 — unas cuatro veces más lento — así que un email
 * válido tardaba visiblemente más que uno inventado y el oráculo que la
 * constante quería cerrar seguía abierto, dado vuelta.
 */
export const BCRYPT_COST = 12;

export const MIN_PASSWORD_LENGTH = 10;

/**
 * bcrypt silently truncates at 72 bytes. Without an upper bound a longer
 * password appears to be set while only its first 72 bytes ever matter.
 */
export const MAX_PASSWORD_BYTES = 72;
