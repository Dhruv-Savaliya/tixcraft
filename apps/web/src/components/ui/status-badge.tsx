import { AlertCircle, CheckCircle2, Clock, XCircle } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

type BadgeTone = 'neutral' | 'success' | 'error' | 'muted';

interface StatusBadgeProps {
  tone: BadgeTone;
  children: ReactNode;
  className?: string;
}

const TONE_CLASSES: Record<BadgeTone, string> = {
  neutral: 'border-[var(--tix-border)] bg-[var(--tix-tint)] text-[var(--tix-muted)]',
  muted: 'border-[var(--tix-border)] bg-transparent text-[var(--tix-muted)]',
  success: 'border-[var(--tix-success)]/30 bg-[var(--tix-tint)] text-[var(--tix-success)]',
  error: 'border-[var(--tix-error)]/30 bg-[var(--tix-error-bg)] text-[var(--tix-error)]',
};

export function StatusBadge({ tone, children, className }: StatusBadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold',
        TONE_CLASSES[tone],
        className,
      )}
    >
      {tone === 'success' && <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
      {tone === 'error' && <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
      {tone === 'muted' && <XCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
      {tone === 'neutral' && <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
      <span>{children}</span>
    </span>
  );
}
