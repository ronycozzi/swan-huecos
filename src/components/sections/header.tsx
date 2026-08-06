'use client';

import { useState } from 'react';
import { AnimatePresence, motion, useScroll, useSpring } from 'motion/react';

import { Button } from '@/components/ui/button';
import { Container } from '@/components/ui/container';
import { useActiveSection } from '@/lib/hooks/use-active-section';
import { useScrolled } from '@/lib/hooks/use-scrolled';
import { usePrefersReducedMotion } from '@/lib/hooks/use-prefers-reduced-motion';
import { siteContent } from '@/lib/data/site-content';
import { EASE_FLUID } from '@/lib/motion/variants';
import { cn } from '@/lib/cn';

const sectionIds = siteContent.nav.map((item) => item.href.replace('#', ''));

export function Header({ ctaPrimary }: { ctaPrimary: string }) {
  const scrolled = useScrolled(32);
  const activeId = useActiveSection(sectionIds);
  const [menuOpen, setMenuOpen] = useState(false);
  const prefersReducedMotion = usePrefersReducedMotion();
  const { scrollYProgress } = useScroll();
  const progress = useSpring(scrollYProgress, { stiffness: 120, damping: 24, mass: 0.2 });

  return (
    <header
      className={cn(
        'fixed inset-x-0 top-0 z-50 transition-[background-color,backdrop-filter,border-color] duration-500',
        scrolled
          ? 'border-b border-border bg-bg-primary/80 backdrop-blur-md'
          : 'border-b border-transparent bg-transparent',
      )}
    >
      <motion.div
        aria-hidden
        className="absolute inset-x-0 bottom-0 h-px origin-left bg-champagne-dark"
        style={prefersReducedMotion ? undefined : { scaleX: progress }}
      />

      <Container className="flex h-20 items-center justify-between">
        <motion.a
          href="#top"
          initial={prefersReducedMotion ? undefined : { opacity: 0, y: -12 }}
          animate={prefersReducedMotion ? undefined : { opacity: 1, y: 0 }}
          transition={{ duration: 0.7, ease: EASE_FLUID }}
          className="font-display text-xl font-medium tracking-[0.02em] text-text-primary"
        >
          {siteContent.brand.name}
        </motion.a>

        <nav className="hidden items-center gap-9 md:flex">
          {siteContent.nav.map((item) => {
            const id = item.href.replace('#', '');
            const isActive = activeId === id;
            return (
              <a
                key={item.href}
                href={item.href}
                className={cn(
                  'relative py-1 font-body text-sm font-medium tracking-[0.01em] transition-colors duration-300',
                  isActive ? 'text-text-primary' : 'text-text-secondary hover:text-text-primary',
                )}
              >
                {item.label}
                <span
                  aria-hidden
                  className={cn(
                    'absolute inset-x-0 -bottom-1 h-px origin-left bg-champagne-dark transition-transform duration-300',
                    isActive ? 'scale-x-100' : 'scale-x-0',
                  )}
                />
              </a>
            );
          })}
        </nav>

        <div className="flex items-center gap-4">
          <Button href="#reservas" variant="primary" className="hidden sm:inline-flex">
            {ctaPrimary}
          </Button>

          <button
            type="button"
            onClick={() => setMenuOpen((open) => !open)}
            aria-expanded={menuOpen}
            aria-label={menuOpen ? 'Cerrar menú' : 'Abrir menú'}
            className="relative flex h-10 w-10 flex-col items-center justify-center gap-1.5 md:hidden"
          >
            <span
              aria-hidden
              className={cn(
                'h-px w-6 bg-text-primary transition-transform duration-300',
                menuOpen && 'translate-y-[3.5px] rotate-45',
              )}
            />
            <span
              aria-hidden
              className={cn(
                'h-px w-6 bg-text-primary transition-transform duration-300',
                menuOpen && '-translate-y-[3.5px] -rotate-45',
              )}
            />
          </button>
        </div>
      </Container>

      <AnimatePresence>
        {menuOpen ? (
          <motion.div
            initial={prefersReducedMotion ? undefined : { opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={prefersReducedMotion ? undefined : { opacity: 0, height: 0 }}
            transition={{ duration: prefersReducedMotion ? 0 : 0.35, ease: EASE_FLUID }}
            className="overflow-hidden border-b border-border bg-bg-primary md:hidden"
          >
            <Container className="flex flex-col gap-1 py-4">
              {siteContent.nav.map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  onClick={() => setMenuOpen(false)}
                  className="py-3 font-body text-base font-medium text-text-primary"
                >
                  {item.label}
                </a>
              ))}
              <Button
                href="#reservas"
                variant="primary"
                className="mt-2 w-full sm:hidden"
                onClick={() => setMenuOpen(false)}
              >
                {ctaPrimary}
              </Button>
            </Container>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </header>
  );
}
