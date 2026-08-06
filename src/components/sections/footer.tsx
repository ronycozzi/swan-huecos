import { Container } from '@/components/ui/container';
import { Reveal } from '@/components/ui/reveal';
import { staggerChildren, fadeUp } from '@/lib/motion/variants';
import { siteContent } from '@/lib/data/site-content';

const year = new Date().getFullYear();

export function Footer() {
  const { footer, brand, nav } = siteContent;

  return (
    <footer className="border-t border-border bg-bg-secondary">
      <Reveal
        as="div"
        variants={staggerChildren(0.1)}
        amount={0.15}
        className="mx-auto grid w-full max-w-[1440px] grid-cols-1 gap-12 px-[clamp(1.25rem,5vw,5rem)] py-16 sm:grid-cols-2 lg:grid-cols-4"
      >
        <Reveal as="div" variants={fadeUp}>
          <p className="font-display text-xl font-medium text-text-primary">{brand.name}</p>
          <p className="mt-3 max-w-[26ch] text-sm leading-relaxed text-text-secondary">
            {footer.address}
          </p>
        </Reveal>

        <Reveal as="div" variants={fadeUp}>
          <p className="font-body text-[0.6875rem] font-semibold uppercase tracking-[0.16em] text-champagne-dark">
            Navegación
          </p>
          <ul className="mt-4 flex flex-col gap-2.5">
            {nav.map((item) => (
              <li key={item.href}>
                <a
                  href={item.href}
                  className="text-sm text-text-secondary transition-colors hover:text-text-primary"
                >
                  {item.label}
                </a>
              </li>
            ))}
          </ul>
        </Reveal>

        <Reveal as="div" variants={fadeUp}>
          <p className="font-body text-[0.6875rem] font-semibold uppercase tracking-[0.16em] text-champagne-dark">
            Contacto
          </p>
          <ul className="mt-4 flex flex-col gap-2.5 text-sm italic text-text-secondary">
            <li>{footer.whatsapp}</li>
            <li>{footer.instagram}</li>
          </ul>
        </Reveal>

        <Reveal as="div" variants={fadeUp}>
          <p className="font-body text-[0.6875rem] font-semibold uppercase tracking-[0.16em] text-champagne-dark">
            Horarios
          </p>
          <p className="mt-4 text-sm italic text-text-secondary">{footer.hours}</p>
        </Reveal>
      </Reveal>

      <div className="border-t border-border">
        <Container className="flex flex-col gap-2 py-6 text-xs text-text-secondary sm:flex-row sm:items-center sm:justify-between">
          <p>
            © {year} {brand.name}
          </p>
          <p className="italic">{footer.legalNote}</p>
        </Container>
      </div>
    </footer>
  );
}
