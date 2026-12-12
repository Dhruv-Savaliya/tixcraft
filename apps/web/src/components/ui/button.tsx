import type { ButtonHTMLAttributes } from 'react';
import { cn } from '@/lib/cn';

type ButtonVariant = 'primary' | 'secondary' | 'ghost';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    'bg-[var(--tix-primary)] text-[var(--tix-on-primary)] hover:bg-[var(--tix-primary-hover)] disabled:opacity-60',
  secondary:
    'border border-[var(--tix-border)] bg-[var(--tix-surface)] text-[var(--tix-text)] hover:bg-[var(--tix-tint)]',
  ghost: 'text-[var(--tix-muted)] hover:bg-[var(--tix-tint)] hover:text-[var(--tix-text)]',
};

export function Button({ className, variant = 'primary', type = 'button', ...props }: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(
        'inline-flex min-h-10 items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors active:translate-y-px disabled:cursor-not-allowed disabled:opacity-60',
        VARIANT_CLASSES[variant],
        className,
      )}
      {...props}
    />
  );
}
