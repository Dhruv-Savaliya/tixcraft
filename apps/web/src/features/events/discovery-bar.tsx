import { cn } from '@/lib/cn';

export interface QuickState {
  weekend: boolean;
  free: boolean;
  category: string | null;
}

export const NO_QUICK: QuickState = { weekend: false, free: false, category: null };

function Chip({
  pressed,
  onClick,
  children,
  capitalize = false,
}: {
  pressed: boolean;
  onClick: () => void;
  children: string;
  capitalize?: boolean;
}) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={cn(
        'inline-flex min-h-11 items-center rounded-full border px-4 text-sm font-medium whitespace-nowrap transition-colors',
        capitalize && 'capitalize',
        pressed
          ? 'border-[var(--tix-primary)] bg-[var(--tix-primary)] text-[var(--tix-on-primary)]'
          : 'border-[var(--tix-border)] bg-[var(--tix-surface)] hover:bg-[var(--tix-tint)]',
      )}
    >
      {children}
    </button>
  );
}

interface DiscoveryBarProps {
  quick: QuickState;
  categories: string[];
  onChange: (next: QuickState) => void;
}

/** One tap narrows the list. Chips are real filters sent to the API, not client-side hiding. */
export function DiscoveryBar({ quick, categories, onChange }: DiscoveryBarProps) {
  return (
    <div className="space-y-3">
      <div role="group" aria-label="Quick filters" className="flex flex-wrap gap-2">
        <Chip
          pressed={quick.weekend}
          onClick={() => onChange({ ...quick, weekend: !quick.weekend })}
        >
          This weekend
        </Chip>
        <Chip pressed={quick.free} onClick={() => onChange({ ...quick, free: !quick.free })}>
          Free
        </Chip>
      </div>
      {categories.length > 0 && (
        <div role="group" aria-label="Categories" className="flex flex-wrap gap-2">
          {categories.map((category) => (
            <Chip
              capitalize
              key={category}
              pressed={quick.category === category}
              onClick={() =>
                onChange({ ...quick, category: quick.category === category ? null : category })
              }
            >
              {category}
            </Chip>
          ))}
        </div>
      )}
    </div>
  );
}
