import type { ButtonHTMLAttributes } from 'react';
import { cn } from '@/lib/cn';

type ButtonVariant = 'primary' | 'secondary' | 'ghost';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    'bg-[#6D28D9] text-white hover:bg-[#5B21B6] disabled:bg-[#6D28D9]/50 dark:bg-[#7C3AED] dark:hover:bg-[#6D28D9]',
  secondary:
    'border border-[var(--tix-border)] bg-[var(--tix-surface)] text-[var(--tix-text)] hover:bg-slate-100 dark:hover:bg-slate-800',
  ghost:
    'text-[var(--tix-muted)] hover:bg-slate-100 hover:text-[var(--tix-text)] dark:hover:bg-slate-800',
};

export function Button({ className, variant = 'primary', type = 'button', ...props }: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(
        'inline-flex min-h-10 items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-60',
        VARIANT_CLASSES[variant],
        className,
      )}
      {...props}
    />
  );
}
