import { Container } from '@/components/ui/container';
import { Button } from '@/components/ui/button';

export default function NotFound() {
  return (
    <div className="flex min-h-screen items-center bg-bg-primary text-text-primary">
      <Container className="flex flex-col items-start gap-6 py-24">
        <p className="font-mono text-[0.6875rem] font-medium uppercase tracking-[0.24em] text-champagne-dark">
          404
        </p>
        <h1 className="font-display text-3xl font-medium leading-tight text-text-primary sm:text-4xl">
          No encontramos esta página.
        </h1>
        <p className="max-w-[48ch] text-text-secondary">
          Puede que el enlace esté roto o que la página se haya movido.
        </p>
        <Button href="/" variant="primary">
          Volver al inicio
        </Button>
      </Container>
    </div>
  );
}
