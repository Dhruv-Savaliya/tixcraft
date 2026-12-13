import { cn } from '@/lib/cn';
import { Button } from '@/components/ui/button';

interface InterestsPanelProps {
  categories: string[];
  chosen: string[];
  hasAnything: boolean;
  onChange: (categories: string[]) => void;
  onReset: () => void;
}

/** Optional. Choices stay in this browser and only decide which events appear under "Picked for you". */
export function InterestsPanel({
  categories,
  chosen,
  hasAnything,
  onChange,
  onReset,
}: InterestsPanelProps) {
  const options = [...new Set([...categories, ...chosen])].sort();
  const toggle = (category: string) =>
    onChange(
      chosen.includes(category) ? chosen.filter((c) => c !== category) : [...chosen, category],
    );

  return (
    <details className="group rounded-2xl border border-[var(--tix-border)] bg-[var(--tix-surface)] px-4 py-1">
      <summary className="flex min-h-11 cursor-pointer items-center text-sm font-medium text-[var(--tix-primary-text)] marker:content-none">
        Tailor my picks{chosen.length > 0 ? ` (${chosen.length})` : ''}
      </summary>
      <div className="space-y-3 pb-4">
        <p className="text-sm text-[var(--tix-muted)]">
          Choose the categories you like. Your choices are kept in this browser only, and you can
          change or clear them at any time.
        </p>
        <div role="group" aria-label="My interests" className="flex flex-wrap gap-2">
          {options.length === 0 && (
            <p className="text-sm text-[var(--tix-muted)]">Categories appear once events load.</p>
          )}
          {options.map((category) => (
            <button
              key={category}
              type="button"
              aria-pressed={chosen.includes(category)}
              onClick={() => toggle(category)}
              className={cn(
                'inline-flex min-h-11 items-center rounded-full border px-4 text-sm capitalize transition-colors',
                chosen.includes(category)
                  ? 'border-[var(--tix-primary)] bg-[var(--tix-tint)] font-medium text-[var(--tix-primary-text)]'
                  : 'border-[var(--tix-border)] hover:bg-[var(--tix-tint)]',
              )}
            >
              {category}
            </button>
          ))}
        </div>
        {hasAnything && (
          <Button variant="ghost" onClick={onReset}>
            Reset personalisation
          </Button>
        )}
      </div>
    </details>
  );
}
