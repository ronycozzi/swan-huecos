import { Button } from '@/components/ui/button';
import { Container } from '@/components/ui/container';

export default function EnglishNotFound() {
  return (
    <div className="flex min-h-screen items-center bg-bg-primary text-text-primary">
      <Container className="flex flex-col items-start gap-6 py-24">
        <p className="font-mono text-[0.6875rem] font-medium uppercase tracking-[0.24em] text-champagne-dark">
          404
        </p>
        <h1 className="font-display text-3xl font-medium leading-tight text-text-primary sm:text-4xl">
          We could not find this page.
        </h1>
        <p className="max-w-[48ch] text-text-secondary">
          The link may be broken or the page may have moved.
        </p>
        <Button href="/en" variant="primary">
          Back to home
        </Button>
      </Container>
    </div>
  );
}
