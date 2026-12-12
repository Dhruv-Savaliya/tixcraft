import { useId, type InputHTMLAttributes } from 'react';
import { cn } from '@/lib/cn';

interface FieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string | undefined;
}

export function Field({ label, error, className, ...props }: FieldProps) {
  const id = useId();
  return (
    <div className="space-y-1">
      <label htmlFor={id} className="block text-sm font-medium">
        {label}
      </label>
      <input
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        className={cn(
          'min-h-11 w-full rounded-lg border border-[var(--tix-border)] bg-[var(--tix-surface)] px-3 py-2 text-base text-[var(--tix-text)] placeholder:text-[var(--tix-muted)] transition-colors hover:border-[var(--tix-primary)]/50 sm:text-sm',
          error && 'border-[var(--tix-error)]',
          className,
        )}
        {...props}
      />
      {error && (
        <p id={`${id}-error`} className="text-sm text-[var(--tix-error)]">
          {error}
        </p>
      )}
    </div>
  );
}
