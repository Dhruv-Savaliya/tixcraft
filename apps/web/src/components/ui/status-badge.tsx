import { AlertCircle, CheckCircle2, Clock } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

type BadgeTone = 'neutral' | 'success' | 'error';

interface StatusBadgeProps {
  tone: BadgeTone;
  children: ReactNode;
  className?: string;
}

const TONE_CLASSES: Record<BadgeTone, string> = {
  neutral:
    'border-slate-300 bg-slate-100 text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200',
  success:
    'border-emerald-300 bg-emerald-50 text-[#166534] dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300',
  error:
    'border-red-300 bg-red-50 text-[#B91C1C] dark:border-red-800 dark:bg-red-950/60 dark:text-red-300',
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
      {tone === 'neutral' && <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
      <span>{children}</span>
    </span>
  );
}
