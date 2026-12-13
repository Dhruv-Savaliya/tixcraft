'use client';

import { cn } from '@/lib/cn';

interface SegmentedProps<T extends string> {
  label: string;
  value: T;
  options: readonly { value: T; label: string }[];
  onChange: (value: T) => void;
}

/** A small single-choice control (radio group) for switching a list between a few views. */
export function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
}: SegmentedProps<T>) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="inline-flex rounded-lg border border-[var(--tix-border)] p-0.5"
    >
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="radio"
          aria-checked={value === option.value}
          onClick={() => onChange(option.value)}
          className={cn(
            'min-h-11 rounded-md px-3 text-sm font-medium text-[var(--tix-muted)] transition-colors',
            value === option.value && 'bg-[var(--tix-tint)] text-[var(--tix-text)]',
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
