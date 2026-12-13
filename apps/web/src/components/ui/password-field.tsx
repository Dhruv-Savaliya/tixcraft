'use client';

import { useId, useState, type InputHTMLAttributes } from 'react';
import { cn } from '@/lib/cn';

interface PasswordFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label: string;
  error?: string | undefined;
}

/** Password input with a Show/Hide toggle. Keeps autocomplete so password managers still work. */
export function PasswordField({ label, error, className, ...props }: PasswordFieldProps) {
  const id = useId();
  const [visible, setVisible] = useState(false);
  return (
    <div className="space-y-1">
      <label htmlFor={id} className="block text-sm font-medium">
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          type={visible ? 'text' : 'password'}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          className={cn(
            'min-h-11 w-full rounded-lg border border-[var(--tix-border)] bg-[var(--tix-surface)] py-2 pr-16 pl-3 text-base text-[var(--tix-text)] transition-colors hover:border-[var(--tix-primary)]/50 sm:text-sm',
            error && 'border-[var(--tix-error)]',
            className,
          )}
          {...props}
        />
        <button
          type="button"
          aria-pressed={visible}
          onClick={() => setVisible((v) => !v)}
          className="absolute inset-y-0 right-0 min-w-14 rounded-r-lg px-3 text-sm font-medium text-[var(--tix-primary-text)] hover:bg-[var(--tix-tint)]"
        >
          {visible ? 'Hide' : 'Show'}
        </button>
      </div>
      {error && (
        <p id={`${id}-error`} className="text-sm text-[var(--tix-error)]">
          {error}
        </p>
      )}
    </div>
  );
}

/** Live checklist: each rule turns met as the user types, and says so to assistive tech. */
export function PasswordRules({ value }: { value: string }) {
  const rules = [{ label: 'At least 8 characters', met: value.length >= 8 }];
  return (
    <ul className="space-y-1 text-sm" aria-label="Requirements">
      {rules.map((rule) => (
        <li
          key={rule.label}
          data-met={rule.met}
          className={rule.met ? 'text-[var(--tix-primary-text)]' : 'text-[var(--tix-muted)]'}
        >
          <span aria-hidden="true">{rule.met ? '✓ ' : '○ '}</span>
          {rule.label}
          <span className="sr-only">{rule.met ? ' (met)' : ' (not met yet)'}</span>
        </li>
      ))}
    </ul>
  );
}
