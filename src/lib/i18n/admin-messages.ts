import type { Locale } from '@/lib/i18n/locale-client';

/**
 * Small, dependency-free translation helper shared by server-rendered admin
 * pages and client-side panel controls. Keeping the two variants together at
 * each call site makes it clear which text is product data (left untouched)
 * and which is panel chrome (localized here).
 */
export type AdminMessages = {
  locale: Locale;
  dateLocale: 'es-AR' | 'en-US';
  text: (spanish: string, english: string) => string;
  plural: (
    count: number,
    spanishSingular: string,
    spanishPlural: string,
    englishSingular: string,
    englishPlural: string,
  ) => string;
};

export function getAdminMessages(locale: Locale): AdminMessages {
  return {
    locale,
    dateLocale: locale === 'en' ? 'en-US' : 'es-AR',
    text: (spanish, english) => (locale === 'en' ? english : spanish),
    plural: (count, spanishSingular, spanishPlural, englishSingular, englishPlural) =>
      locale === 'en'
        ? count === 1
          ? englishSingular
          : englishPlural
        : count === 1
          ? spanishSingular
          : spanishPlural,
  };
}

/** Calendar grids start on Monday, unlike business weekday values (0=Sunday). */
export function adminWeekdayLabels(locale: Locale): readonly string[] {
  return locale === 'en'
    ? ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
    : ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
}

/**
 * Admin Server Actions predate the locale preference and return their
 * validation details as Spanish strings. The actions deliberately retain
 * those stable return values (tests and non-UI callers depend on them), so
 * the panel translates them at its display boundary instead.
 */
const ADMIN_ACTION_ERRORS: Record<string, string> = {
  'Demasiados intentos. Esperá unos minutos y volvé a probar.':
    'Too many attempts. Wait a few minutes and try again.',
  'La contraseña actual no es correcta.': 'The current password is incorrect.',
  'Completá los dos campos de contraseña.': 'Complete both password fields.',
  'La nueva contraseña y su confirmación no coinciden.':
    'The new password and its confirmation do not match.',
  'La nueva contraseña es demasiado larga (máximo 72 bytes).':
    'The new password is too long (maximum 72 bytes).',
  'La nueva contraseña tiene que ser distinta de la actual.':
    'The new password must be different from the current one.',
  'Tu cuenta ya no está activa. Volvé a iniciar sesión.':
    'Your account is no longer active. Sign in again.',
  'La contraseña o la sesión cambiaron mientras guardabas. Ingresá nuevamente e intentá otra vez.':
    'The password or session changed while you were saving. Sign in again and try once more.',
  'Elegí un servicio.': 'Choose a service.',
  'Escribí el nombre.': 'Enter the first name.',
  'Escribí el apellido.': 'Enter the last name.',
  'Escribí el teléfono.': 'Enter the phone number.',
  'Usá 80 letras como máximo.': 'Use 80 characters at most.',
  'Revisá el teléfono: va con código de área, por ejemplo 351 555 0134.':
    'Check the phone number: include the area code, for example 351 555 0134.',
  'Elegí en qué horario puede.': 'Choose what time of day works.',
  'Elegí a quién darle el turno.': 'Choose who gets the slot.',
  'Revisá los datos marcados.': 'Check the highlighted fields.',
  'Ese servicio ya no está disponible. Elegí otro.':
    'That service is no longer available. Choose another one.',
  'Esa persona ya está esperando ese servicio.': 'That person is already waiting for that service.',
  'Esa persona ya no está en la espera.': 'That person is no longer on the waiting list.',
  'Ese hueco ya no está libre.': 'That slot is no longer open.',
  'Ese servicio no entra en este hueco.': 'That service does not fit in this slot.',
  'Ese horario se acaba de ocupar.': 'That time was just taken.',
  'Esa persona ya tiene otro turno a esa hora.':
    'That person already has another appointment at that time.',
  'Origen no permitido.': 'Origin not allowed.',
  'Falla simulada: el servidor no guardó el cambio.':
    'Simulated failure: the server did not save the change.',
  'Tu sesión terminó. Volvé a entrar.': 'Your session ended. Sign in again.',
  'Algo falló de nuestro lado. Probá de nuevo.': 'Something failed on our side. Try again.',
  'No hay conexión con el servidor.': 'Cannot reach the server.',
  'El servidor respondió algo que no esperábamos.': 'The server sent an unexpected response.',
  'Elegí fecha y hora.': 'Choose a date and time.',
  'Nombre, apellido y teléfono son obligatorios.': 'First name, last name, and phone are required.',
  'No encontramos ese turno.': 'We could not find that appointment.',
  'Este turno ya no está activo (fue cancelado o completado) y no se puede reprogramar.':
    'This appointment is no longer active (it was cancelled or completed) and cannot be rescheduled.',
  'La especialidad es demasiado larga.': 'The specialty is too long.',
  'La bio es demasiado larga.': 'The bio is too long.',
  'La imagen tiene una ruta inválida. Subila de nuevo desde el formulario.':
    'The image has an invalid path. Upload it again from the form.',
  'Ya existe una profesional con ese nombre. Probá con otro.':
    'A professional with that name already exists. Try another one.',
  'Uno de los servicios seleccionados ya no existe. Recargá la página e intentá de nuevo.':
    'One of the selected services no longer exists. Refresh the page and try again.',
  'La profesional no es válida. Recargá la página.':
    'The professional is not valid. Refresh the page.',
  'La profesional no es válida. Recargá la página e intentá de nuevo.':
    'The professional is not valid. Refresh the page and try again.',
  'La profesional ya no existe. Recargá la página.':
    'That professional no longer exists. Refresh the page.',
  'La profesional ya no existe. Recargá la página e intentá de nuevo.':
    'That professional no longer exists. Refresh the page and try again.',
  'La fecha no es válida.': 'The date is not valid.',
  'Elegí una fecha.': 'Choose a date.',
  'Si no es un día cerrado, indicá el horario especial (inicio y fin).':
    'If it is not a closed day, enter the special hours (start and end).',
  'El horario especial tiene un formato inválido.': 'The special hours format is invalid.',
  'El horario especial es inválido: el fin debe ser después del inicio.':
    'The special hours are invalid: the end must be after the start.',
  'La categoría es obligatoria.': 'The category is required.',
  'La descripción corta es obligatoria.': 'The short description is required.',
  'La descripción corta es demasiado larga.': 'The short description is too long.',
  'La descripción completa es obligatoria.': 'The full description is required.',
  'La descripción completa es demasiado larga.': 'The full description is too long.',
  'La duración debe ser un número entero de entre 1 y 1440 minutos.':
    'The duration must be a whole number between 1 and 1440 minutes.',
  'El cupo debe ser un número entero de entre 1 y 1000 personas.':
    'Capacity must be a whole number between 1 and 1000 people.',
  'El precio debe ser un número válido entre 0 y 99.999.999,99.':
    'The price must be a valid number between 0 and 99,999,999.99.',
  'Ya existe un servicio con ese nombre. Probá con otro.':
    'A service with that name already exists. Try another one.',
  'Una de las profesionales seleccionadas ya no existe. Recargá la página e intentá de nuevo.':
    'One of the selected professionals no longer exists. Refresh the page and try again.',
  'El servicio no es válido. Recargá la página.': 'The service is not valid. Refresh the page.',
  'El servicio ya no existe. Recargá la página.':
    'That service no longer exists. Refresh the page.',
  'Completá todos los campos.': 'Complete all fields.',
  'Completá el eyebrow, el título y al menos un párrafo.':
    'Complete the eyebrow, title, and at least one paragraph.',
  'Completá el WhatsApp, la dirección y los horarios.':
    'Complete WhatsApp, address, and opening hours.',
  'Alguno de los campos supera el largo máximo permitido.':
    'One of the fields exceeds the maximum allowed length.',
  'Destino inválido.': 'Invalid destination.',
  'No se recibió ningún archivo.': 'No file was received.',
  'Formato no soportado. Usá JPG, PNG o WEBP.': 'Unsupported format. Use JPG, PNG, or WEBP.',
  'La imagen no puede superar 5 MB.': 'The image cannot exceed 5 MB.',
  'El archivo no coincide con un JPG, PNG o WEBP válido.':
    'The file is not a valid JPG, PNG, or WEBP image.',
  'La imagen está dañada o incompleta.': 'The image is damaged or incomplete.',
  'La imagen tiene dimensiones demasiado grandes. Usá una de hasta 12.000 px y 50 megapíxeles.':
    'The image dimensions are too large. Use one up to 12,000 px and 50 megapixels.',
  'No se pudo guardar la imagen. Esperá un momento y volvé a intentarlo.':
    'The image could not be saved. Wait a moment and try again.',
  'Ese horario ya está ocupado. Elegí otro.': 'That time is already taken. Choose another one.',
  'No se pudo crear el turno. Revisá los datos.':
    'The appointment could not be created. Check the details.',
  'No se pudo reprogramar el turno.': 'The appointment could not be rescheduled.',
  'El nombre debe tener entre 2 y 120 caracteres.':
    'The name must be between 2 and 120 characters.',
  'La descripción no puede superar 300 caracteres.':
    'The description cannot exceed 300 characters.',
  'Ingresá un precio válido.': 'Enter a valid price.',
  'Los minutos que suma el adicional tienen que ser un número entero entre 0 y 480.':
    'The add-on minutes must be a whole number between 0 and 480.',
  'El orden debe ser un número entero válido.': 'The display order must be a valid whole number.',
  'Uno de los servicios ya no es válido.': 'One of the services is no longer valid.',
  'Uno de los servicios fue eliminado. Recargá la página.':
    'One of the services was deleted. Refresh the page.',
  'Ya existe un adicional con ese nombre. Probá con otro.':
    'An add-on with that name already exists. Try another one.',
  'El adicional no es válido.': 'The add-on is not valid.',
  'El adicional ya no existe.': 'That add-on no longer exists.',
  'Ya existe una excepción para esta profesional en esta fecha. Editala o borrala antes de agregar otra.':
    'An exception for this professional already exists on this date. Edit or delete it before adding another one.',
  'Ya existe una excepción para todo el negocio en esta fecha. Editala o borrala antes de agregar otra.':
    'An exception for the entire business already exists on this date. Edit or delete it before adding another one.',
  'La profesional seleccionada ya no existe. Recargá la página e intentá de nuevo.':
    'The selected professional no longer exists. Refresh the page and try again.',
  'Los horarios cambiaron desde que abriste esta página (otra pestaña o alguien más los editó). Recargá para ver los actuales y volvé a aplicar tu cambio.':
    'The hours changed since you opened this page (another tab or someone else edited them). Refresh to see the current ones and apply your change again.',
  'Ingresá un número de WhatsApp válido, con código de área.':
    'Enter a valid WhatsApp number with an area code.',
  'Ingresá un usuario o enlace válido de Instagram, o dejá el campo vacío.':
    'Enter a valid Instagram username or link, or leave the field blank.',
};

export function localizeAdminActionError(message: string, locale: Locale): string {
  if (locale === 'es') return message;

  const exact = ADMIN_ACTION_ERRORS[message];
  if (exact) return exact;

  const passwordLength = message.match(
    /^La nueva contraseña tiene que tener al menos (\d+) caracteres\.$/,
  );
  if (passwordLength)
    return `The new password must be at least ${passwordLength[1]} characters long.`;

  const nameLength = message.match(/^El nombre debe tener al menos (\d+) caracteres\.$/);
  if (nameLength) return `The name must be at least ${nameLength[1]} characters long.`;

  const nameMaximum = message.match(/^El nombre no puede superar (\d+) caracteres\.$/);
  if (nameMaximum) return `The name cannot exceed ${nameMaximum[1]} characters.`;

  const categoryMaximum = message.match(/^La categoría no puede superar (\d+) caracteres\.$/);
  if (categoryMaximum) return `The category cannot exceed ${categoryMaximum[1]} characters.`;

  const reasonMaximum = message.match(/^El motivo no puede superar los (\d+) caracteres\.$/);
  if (reasonMaximum) return `The reason cannot exceed ${reasonMaximum[1]} characters.`;

  const benefitsMaximum = message.match(
    /^Cargá hasta (\d+) beneficios de no más de (\d+) caracteres cada uno\.$/,
  );
  if (benefitsMaximum) {
    return `Enter up to ${benefitsMaximum[1]} benefits with no more than ${benefitsMaximum[2]} characters each.`;
  }

  const contentParagraphsMaximum = message.match(
    /^Cargá hasta (\d+) párrafos y ([\d.]+) caracteres en total\.$/,
  );
  if (contentParagraphsMaximum) {
    const total = Number(contentParagraphsMaximum[2].replaceAll('.', ''));
    return `Enter up to ${contentParagraphsMaximum[1]} paragraphs and ${total.toLocaleString('en-US')} characters in total.`;
  }

  const addOnStale =
    'Otra persona editó este adicional mientras tenías el formulario abierto. Recargá la página para ver la versión actual y volvé a aplicar tus cambios.';
  if (message === addOnStale) {
    return 'Someone else edited this add-on while you had the form open. Refresh the page to see the current version and apply your changes again.';
  }

  const weekdays: Record<string, string> = {
    Domingo: 'Sunday',
    Lunes: 'Monday',
    Martes: 'Tuesday',
    Miércoles: 'Wednesday',
    Jueves: 'Thursday',
    Viernes: 'Friday',
    Sábado: 'Saturday',
  };
  const missingHours = message.match(/^Falta el horario de (.+)\.$/);
  if (missingHours && weekdays[missingHours[1]]) {
    return `Opening hours are missing for ${weekdays[missingHours[1]]}.`;
  }

  const invalidHoursFormat = message.match(/^El horario de (.+) tiene un formato inválido\.$/);
  if (invalidHoursFormat && weekdays[invalidHoursFormat[1]]) {
    return `The hours for ${weekdays[invalidHoursFormat[1]]} have an invalid format.`;
  }

  const invalidBusinessHours = message.match(
    /^El horario de (.+) es inválido: el cierre debe ser después de la apertura\.$/,
  );
  if (invalidBusinessHours && weekdays[invalidBusinessHours[1]]) {
    return `The hours for ${weekdays[invalidBusinessHours[1]]} are invalid: closing time must be after opening time.`;
  }

  const invalidProfessionalHours = message.match(
    /^El horario de (.+) es inválido: el fin debe ser después del inicio\.$/,
  );
  if (invalidProfessionalHours && weekdays[invalidProfessionalHours[1]]) {
    return `The hours for ${weekdays[invalidProfessionalHours[1]]} are invalid: end time must be after start time.`;
  }

  const closedDay = message.match(
    /^Ese día ya tiene (\d+) turnos? reservado(?:s)?\. Cerrarlo no los cancela: van a seguir agendados y las clientas los van a dar por válidos\. Mirá el (\d{4}-\d{2}-\d{2}) en el Calendario y avisales antes, o guardá igual si ya lo resolviste\.$/,
  );
  if (closedDay) {
    const count = Number(closedDay[1]);
    return `That day already has ${count} booked ${count === 1 ? 'appointment' : 'appointments'}. Closing it does not cancel them: they remain on the schedule and clients will consider them valid. Check ${closedDay[2]} in the Calendar and notify them first, or save anyway if you have already resolved it.`;
  }

  const outsideHours = message.match(
    /^Hay (\d+) turnos? ya reservado(?:s)? que queda(?:n)? fuera del horario nuevo\. No se cancelan solos: van a seguir agendados en un horario en el que la web dice que están cerrados\. Revisalos en el Calendario, o guardá igual si ya lo resolviste\.$/,
  );
  if (outsideHours) {
    const count = Number(outsideHours[1]);
    return `There ${count === 1 ? 'is' : 'are'} already ${count} booked ${count === 1 ? 'appointment' : 'appointments'} outside the new hours. They are not cancelled automatically: they remain on the schedule at a time when the website says the business is closed. Review them in the Calendar, or save anyway if you have already resolved it.`;
  }

  const staleProfessional =
    'Otra persona editó esta profesional mientras tenías el formulario abierto. Recargá la página para ver la versión actual y volvé a aplicar tus cambios.';
  if (message === staleProfessional) {
    return 'Someone else edited this professional while you had the form open. Refresh the page to see the current version and apply your changes again.';
  }

  const staleService =
    'Otra persona editó este servicio mientras tenías el formulario abierto. Recargá la página para ver la versión actual y volvé a aplicar tus cambios.';
  if (message === staleService) {
    return 'Someone else edited this service while you had the form open. Refresh the page to see the current version and apply your changes again.';
  }

  return message;
}
