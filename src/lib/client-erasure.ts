/**
 * Borrado de los datos personales de una clienta, sin borrar sus turnos.
 *
 * La política de privacidad promete, textual: "Podés pedirnos, en cualquier
 * momento y sin costo, [...] pedir que los borremos", y en retención: "Si nos
 * pedís que los borremos, los borramos, salvo lo que estemos obligados a
 * conservar". Hasta ahora el sitio prometía un derecho que el producto no
 * podía ejercer: no existía ni una sola ruta de borrado en todo el código.
 *
 * Se ANONIMIZA, no se borra la fila. Dos razones, y las dos importan:
 *
 * 1. `Appointment.clientId` es `onDelete: Restrict`, así que borrar la fila es
 *    literalmente imposible mientras tenga turnos. No es un obstáculo técnico
 *    a esquivar: es el schema protegiendo el histórico.
 * 2. Es lo que la propia política reserva con "salvo lo que estemos obligados
 *    a conservar". El salón necesita saber que el martes a las 15 hubo un
 *    turno de depilación que se cobró; no necesita saber de quién era.
 *
 * Lo que queda después: el turno, su horario, su servicio, su profesional y su
 * precio. Lo que se va: nombre, apellido, teléfono, email, el consentimiento,
 * las observaciones que ella escribió, y los avisos que la nombraban.
 */

/**
 * Prefijo del teléfono sintético de una clienta anonimizada.
 *
 * `Client.phone` es la clave única y no puede quedar vacía sin que dos
 * borrados choquen entre sí, así que se reemplaza por un valor único e
 * inconfundible en vez de por un string vacío. Los dos puntos garantizan que
 * ningún teléfono real —ni con el formato más raro— colisione con esto, y que
 * quien mire la tabla a mano entienda de una qué está viendo.
 */
export const ERASED_PHONE_PREFIX = 'borrado:';

/** Lo que se muestra donde iba el nombre. */
export const ERASED_CLIENT_NAME = 'Datos borrados';

/**
 * Si los datos de esta clienta ya fueron borrados.
 *
 * Se deriva del teléfono y no del nombre a propósito: un nombre es texto que
 * la clienta eligió y alguien podría, en teoría, llamarse igual que el
 * placeholder. El prefijo del teléfono no puede aparecer por accidente.
 */
export function isErasedClient(phone: string): boolean {
  return phone.startsWith(ERASED_PHONE_PREFIX);
}

/** El teléfono sintético con el que se reemplaza el real. */
export function erasedPhoneFor(clientId: string): string {
  return `${ERASED_PHONE_PREFIX}${clientId}`;
}
