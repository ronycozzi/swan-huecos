import { Container } from '@/components/ui/container';
import { CurrentLine } from '@/components/ui/current-line';

type SectionDividerProps = {
  flip?: boolean;
};

/** Recurring current-line motif marking the seam between two sections. */
export function SectionDivider({ flip = false }: SectionDividerProps) {
  return (
    <Container>
      <CurrentLine flip={flip} className="h-10 opacity-60 sm:h-12" />
    </Container>
  );
}
