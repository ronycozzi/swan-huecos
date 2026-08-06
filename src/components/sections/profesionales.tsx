import { Container } from '@/components/ui/container';
import { SectionHeading } from '@/components/ui/section-heading';
import { Reveal } from '@/components/ui/reveal';
import { fadeUp } from '@/lib/motion/variants';
import type { Professional } from '@/lib/data/types';
import type { siteContent } from '@/lib/data/site-content';

type ProfesionalesProps = {
  professionals: Professional[];
  content: (typeof siteContent)['profesionales'];
};

/**
 * Editorial roster, not a card grid — the brief explicitly asked to avoid
 * "tres tarjetas". Hairline-separated rows read like a masthead listing
 * instead of a generic team-grid template.
 */
export function Profesionales({ professionals, content }: ProfesionalesProps) {
  const visible = professionals.filter((p) => p.active && p.visibleOnLanding);
  if (visible.length === 0) return null;

  const { eyebrow, title, description } = content;

  return (
    <section id="profesionales" className="bg-bg-secondary py-24 sm:py-32">
      <Container>
        <SectionHeading eyebrow={eyebrow} title={title} description={description} />

        <div className="mt-14 border-b border-border sm:mt-16">
          {visible.map((professional, i) => (
            <Reveal key={professional.id} as="div" variants={fadeUp} amount={0.4}>
              <article className="grid grid-cols-1 gap-4 border-t border-border py-9 sm:grid-cols-12 sm:items-baseline sm:gap-8">
                <span
                  aria-hidden
                  className="font-mono text-xs text-text-secondary/50 sm:col-span-1"
                >
                  {String(i + 1).padStart(2, '0')}
                </span>
                <div className="sm:col-span-4">
                  <h3 className="font-display text-2xl font-medium leading-tight text-text-primary sm:text-3xl">
                    {professional.name}
                  </h3>
                  <p className="mt-1.5 font-mono text-[0.6875rem] uppercase tracking-[0.14em] text-champagne-dark">
                    {professional.specialty}
                  </p>
                </div>
                <p className="text-sm leading-relaxed text-text-secondary sm:col-span-6 sm:col-start-7">
                  {professional.bio}
                </p>
              </article>
            </Reveal>
          ))}
        </div>
      </Container>
    </section>
  );
}
