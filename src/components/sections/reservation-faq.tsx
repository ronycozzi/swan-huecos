import { Container } from '@/components/ui/container';
import { SectionHeading } from '@/components/ui/section-heading';
import type { PublicLocale } from '@/lib/public-i18n';

/**
 * The price answer depends on whether the salon actually shows prices in the
 * quote.
 *
 * It used to be a constant claiming "apenas elegís el servicio ves el valor".
 * The catalogue never serializes prices, by design. `priceVisible` governs
 * the estimate after a service is selected, so the answer cannot infer the
 * behavior from `service.price` on a public card.
 */
function priceAnswer(showsPrices: boolean, locale: PublicLocale): string {
  if (locale === 'en') {
    return showsPrices
      ? 'After choosing the service, before choosing a professional, and again in the final summary before you confirm. If you add an extra, you can see the updated total right there.'
      : 'We confirm prices with you before the appointment. If you add an extra while booking, you will see what it adds there.';
  }
  return showsPrices
    ? 'Después de elegir el servicio, antes de seleccionar profesional, y otra vez en el resumen final antes de confirmar. Si sumás un adicional, ahí mismo ves cómo queda el total.'
    : 'Los valores los confirmamos con vos antes del turno. Si sumás un adicional al reservar, vas a ver ahí lo que agrega.';
}

const questions = [
  {
    question: '¿Cómo reservo un turno?',
    answer:
      'Elegí el servicio, la profesional —o la primera disponible—, la fecha y el horario. Después completás tus datos y revisás el resumen antes de confirmar.',
  },
  {
    question: '¿Puedo elegir a la profesional?',
    answer:
      'Sí. Podés seleccionar a una profesional habilitada para el servicio o continuar con cualquier profesional disponible.',
  },
  {
    question: '¿Qué datos necesito para reservar?',
    answer:
      'Pedimos los datos necesarios para identificar y contactarte por tu turno. El correo electrónico y las observaciones son opcionales.',
  },
] as const;

const englishQuestions = [
  {
    question: 'How do I book an appointment?',
    answer:
      'Choose the service, the professional—or the first one available—the date and time. Then enter your details and review the summary before confirming.',
  },
  {
    question: 'Can I choose my professional?',
    answer:
      'Yes. You can select a professional qualified for the service or continue with any available professional.',
  },
  {
    question: 'What details do I need to book?',
    answer:
      'We ask for the information needed to identify and contact you about your appointment. Email and notes are optional.',
  },
] as const;

/**
 * Answers the booking objections that repeatedly cause users to leave a
 * service landing before starting the form. This is visible, native HTML
 * content — intentionally no FAQ structured data, since it is here for
 * people rather than to pursue a search-result decoration.
 */
export function ReservationFaq({
  showsPrices = false,
  locale,
}: {
  showsPrices?: boolean;
  locale: PublicLocale;
}) {
  // Built per render, not at module scope: the price answer depends on the
  // current quote policy.
  const source = locale === 'en' ? englishQuestions : questions;
  const items = [
    source[0],
    source[1],
    {
      question: locale === 'en' ? 'When will I see the appointment price?' : '¿Cuándo veo el valor del turno?',
      answer: priceAnswer(showsPrices, locale),
    },
    source[2],
  ];

  return (
    <section id="preguntas" className="border-y border-border bg-bg-secondary py-24 sm:py-32">
      {/* `relative z-10` sobre el contenido, no sobre la sección: la costura de
          Reservas sangra hacia arriba dentro de esta sección y `#reservas` es
          `z-0`, así que se pinta encima de todo `#preguntas`. Ver la nota de
          animated-line.tsx. Subir la sección entera taparía la costura con
          este fondo opaco; subir sólo el contenido la deja verse alrededor. */}
      <Container className="relative z-10">
        <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:gap-16">
          <div className="lg:col-span-5">
            <SectionHeading
              eyebrow={locale === 'en' ? 'Before you book' : 'Antes de reservar'}
              title={
                locale === 'en'
                  ? 'Everything clear before you choose your appointment.'
                  : 'Todo claro antes de elegir tu turno.'
              }
              description={
                locale === 'en'
                  ? 'These answers help you know what to expect from the booking process.'
                  : 'Estas respuestas te ayudan a saber qué esperar del proceso de reserva.'
              }
              accent="wine"
            />
          </div>

          <div className="border-t border-border lg:col-span-6 lg:col-start-7">
            {items.map(({ question, answer }) => (
              <details key={question} className="group border-b border-border py-5">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-6 font-display text-xl font-medium leading-snug text-text-primary marker:hidden focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-champagne-dark sm:text-2xl">
                  {question}
                  <span
                    aria-hidden
                    className="shrink-0 font-body text-xl font-normal text-champagne-dark transition-transform duration-200 group-open:rotate-45"
                  >
                    +
                  </span>
                </summary>
                <p className="max-w-[60ch] pt-4 text-sm leading-relaxed text-text-secondary sm:text-base">
                  {answer}
                </p>
              </details>
            ))}
          </div>
        </div>
      </Container>
    </section>
  );
}
