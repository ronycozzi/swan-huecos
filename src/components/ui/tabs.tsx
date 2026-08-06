import { cn } from '@/lib/cn';

type TabItem = { value: string; label: string };

type TabsProps = {
  items: TabItem[];
  value: string;
  onChange: (value: string) => void;
  className?: string;
};

/**
 * Presentational only — the caller renders whichever panel matches `value`.
 * No current consumer in the app yet; built now because Bloque 4+ (forms
 * for servicios/profesionales) need it immediately and duplicating this
 * later would be worse than building it slightly ahead.
 */
export function Tabs({ items, value, onChange, className }: TabsProps) {
  return (
    <div role="tablist" className={cn('flex gap-6 border-b border-border', className)}>
      {items.map((item) => {
        const isActive = item.value === value;
        return (
          <button
            key={item.value}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange(item.value)}
            className={cn(
              'relative pb-3 font-body text-sm font-medium transition-colors duration-200',
              isActive ? 'text-text-primary' : 'text-text-secondary hover:text-text-primary',
            )}
          >
            {item.label}
            <span
              aria-hidden="true"
              className={cn(
                'absolute inset-x-0 -bottom-px h-px origin-left bg-champagne-dark transition-transform duration-300',
                isActive ? 'scale-x-100' : 'scale-x-0',
              )}
            />
          </button>
        );
      })}
    </div>
  );
}
