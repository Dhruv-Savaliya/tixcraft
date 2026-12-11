import { AlertTriangle, RefreshCw } from 'lucide-react';
import { Button } from './button';

interface ErrorNoticeProps {
  title: string;
  message: string;
  onRetry?: () => void;
  retrying?: boolean;
}

export function ErrorNotice({ title, message, onRetry, retrying = false }: ErrorNoticeProps) {
  return (
    <div
      role="alert"
      className="rounded-xl border border-red-300 bg-red-50 p-4 text-[#B91C1C] dark:border-red-900 dark:bg-red-950/40 dark:text-red-300"
    >
      <div className="flex items-start gap-3">
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
        <div className="min-w-0 flex-1 space-y-2">
          <div>
            <p className="text-sm font-semibold">{title}</p>
            <p className="text-sm break-words opacity-90">{message}</p>
          </div>
          {onRetry && (
            <Button variant="secondary" onClick={onRetry} disabled={retrying}>
              <RefreshCw
                className={retrying ? 'h-4 w-4 animate-spin' : 'h-4 w-4'}
                aria-hidden="true"
              />
              <span>{retrying ? 'Retrying...' : 'Retry connection'}</span>
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
