import { Container } from '@/components/ui/container';
import { SectionHeading } from '@/components/ui/section-heading';
import { Reveal } from '@/components/ui/reveal';
import { staggerChildren, slideInRight } from '@/lib/motion/variants';
import { siteContent } from '@/lib/data/site-content';

export function Nosotros() {
  const { eyebrow, title, paragraphs } = siteContent.nosotros;

  return (
    <section id="nosotros" className="py-24 sm:py-32">
      <Container>
        <div className="grid grid-cols-1 gap-x-16 gap-y-10 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <SectionHeading eyebrow={eyebrow} title={title} />
          </div>

          <Reveal
            as="div"
            variants={staggerChildren(0.15)}
            className="flex flex-col gap-6 lg:col-span-5 lg:col-start-8 lg:pt-2"
          >
            {paragraphs.map((paragraph) => (
              <Reveal
                key={paragraph}
                as="p"
                variants={slideInRight}
                className="text-balance text-base leading-relaxed text-text-secondary"
              >
                {paragraph}
              </Reveal>
            ))}
          </Reveal>
        </div>
      </Container>
    </section>
  );
}
