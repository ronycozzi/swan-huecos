import { Container } from '@/components/ui/container';
import { SectionHeading } from '@/components/ui/section-heading';
import { Reveal } from '@/components/ui/reveal';
import { Card } from '@/components/ui/card';
import { staggerChildren, scaleIn } from '@/lib/motion/variants';
import type { Professional } from '@/lib/data/types';
import { siteContent } from '@/lib/data/site-content';

function initials(name: string) {
  return name
    .replace(/[[\]]/g, '')
    .split(' ')
    .map((part) => part[0])
    .filter(Boolean)
    .slice(0, 2)
    .join('')
    .toUpperCase();
}

type ProfesionalesProps = {
  professionals: Professional[];
};

export function Profesionales({ professionals }: ProfesionalesProps) {
  const visible = professionals.filter((p) => p.active && p.visibleOnLanding);
  if (visible.length === 0) return null;

  const { eyebrow, title, description } = siteContent.profesionales;

  return (
    <section id="profesionales" className="bg-bg-secondary py-24 sm:py-32">
      <Container>
        <SectionHeading eyebrow={eyebrow} title={title} description={description} />

        <Reveal
          as="div"
          variants={staggerChildren(0.12)}
          className="mt-14 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3"
        >
          {visible.map((professional) => (
            <Reveal key={professional.id} as="div" variants={scaleIn}>
              <Card as="article" hoverLift className="group flex h-full flex-col p-7">
                <span
                  aria-hidden
                  className="flex h-14 w-14 items-center justify-center border border-border-strong font-display text-lg text-champagne-dark transition-transform duration-500 ease-[var(--ease-fluid)] group-hover:rotate-6"
                >
                  {initials(professional.name)}
                </span>
                <h3 className="mt-5 font-display text-xl font-medium text-text-primary">
                  {professional.name}
                </h3>
                <p className="mt-1 font-body text-[0.6875rem] font-semibold uppercase tracking-[0.14em] text-champagne-dark">
                  {professional.specialty}
                </p>
                <p className="mt-4 text-sm leading-relaxed text-text-secondary">
                  {professional.bio}
                </p>
              </Card>
            </Reveal>
          ))}
        </Reveal>
      </Container>
    </section>
  );
}
