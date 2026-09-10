'use client';

import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { AnimatePresence, motion, useScroll, useSpring } from 'motion/react';

import { Button } from '@/components/ui/button';
import { Container } from '@/components/ui/container';
import { useActiveSection } from '@/lib/hooks/use-active-section';
import { useScrolled } from '@/lib/hooks/use-scrolled';
import { usePrefersReducedMotion } from '@/lib/hooks/use-prefers-reduced-motion';
import { siteContent } from '@/lib/data/site-content';
import { EASE_FLUID } from '@/lib/motion/variants';
import { cn } from '@/lib/cn';
import { publicNavigation, type PublicLocale } from '@/lib/public-i18n';

const sectionIds = siteContent.nav.map((item) => item.href.replace('#', ''));

export function Header({ ctaPrimary, locale }: { ctaPrimary: string; locale: PublicLocale }) {
  const scrolled = useScrolled(32);
  const activeId = useActiveSection(sectionIds);
  const navigation = publicNavigation(locale);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  // Closing via a nav link collapses instantly instead of over the usual
  // 0.35s: the browser jumps to the target section immediately (plain
  // anchor, no preventDefault), but the drawer is a `fixed` child of the
  // header and kept rendering above page content while it shrinks — at
  // ~300px tall against ~100px of section top padding, the animated close
  // visibly covered the destination section's heading for a third of a
  // second on every tap. Explicit closes (the hamburger button) keep the
  // animation.
  const [closeInstantly, setCloseInstantly] = useState(false);
  const prefersReducedMotion = usePrefersReducedMotion();
  const { scrollYProgress } = useScroll();
  const progress = useSpring(scrollYProgress, { stiffness: 120, damping: 24, mass: 0.2 });

  useEffect(() => {
    if (!menuOpen) return;

    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setCloseInstantly(true);
      setMenuOpen(false);
      menuButtonRef.current?.focus();
    };

    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [menuOpen]);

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
        {/* Entrada por CSS y no por Motion: el nombre del negocio era una de
            las cosas que salían del servidor con opacity 0 y no aparecían
            hasta que hidrataba el bundle. Mismos números que antes. */}
        <a
          href="#top"
          style={{ '--enter-y': '-12px', '--enter-duration': '700ms' } as CSSProperties}
          className="hero-reduced-safe swan-enter font-display text-xl font-medium tracking-[0.02em] text-text-primary"
        >
          {siteContent.brand.name}
        </a>

        <nav className="hidden items-center gap-9 md:flex">
          {navigation.map((item) => {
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
            ref={menuButtonRef}
            type="button"
            onClick={() => {
              setCloseInstantly(false);
              setMenuOpen((open) => !open);
            }}
            aria-expanded={menuOpen}
            aria-controls="mobile-navigation"
            aria-label={menuOpen ? (locale === 'en' ? 'Close menu' : 'Cerrar menú') : locale === 'en' ? 'Open menu' : 'Abrir menú'}
            className="relative flex h-11 w-11 flex-col items-center justify-center gap-1.5 md:hidden"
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
            id="mobile-navigation"
            initial={prefersReducedMotion ? undefined : { opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={prefersReducedMotion ? undefined : { opacity: 0, height: 0 }}
            transition={{ duration: prefersReducedMotion || closeInstantly ? 0 : 0.35, ease: EASE_FLUID }}
            className="overflow-hidden border-b border-border bg-bg-primary md:hidden"
          >
            <Container className="flex flex-col gap-1 py-4">
              {navigation.map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  onClick={() => {
                    setCloseInstantly(true);
                    setMenuOpen(false);
                  }}
                  className="py-3 font-body text-base font-medium text-text-primary"
                >
                  {item.label}
                </a>
              ))}
              <Button
                href="#reservas"
                variant="primary"
                className="mt-2 w-full sm:hidden"
                onClick={() => {
                  setCloseInstantly(true);
                  setMenuOpen(false);
                }}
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
