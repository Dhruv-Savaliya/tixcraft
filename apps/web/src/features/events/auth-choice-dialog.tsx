import Link from 'next/link';
import type { EventResponse } from '@tixcraft/contracts';
import { Dialog } from '@/components/ui/dialog';
import { loginUrlFor } from '@/lib/return-to';

const primary =
  'inline-flex min-h-11 w-full items-center justify-center rounded-lg bg-[var(--tix-primary)] px-5 text-sm font-medium text-[var(--tix-on-primary)] hover:bg-[var(--tix-primary-hover)]';
const secondary =
  'inline-flex min-h-11 w-full items-center justify-center rounded-lg border border-[var(--tix-border)] px-5 text-sm font-medium hover:bg-[var(--tix-tint)]';

/** Shown when a guest presses Book. Carries only the event id so they land back on it. */
export function AuthChoiceDialog({
  event,
  onClose,
}: {
  event: EventResponse;
  onClose: () => void;
}) {
  return (
    <Dialog title="Ready to reserve your seats?" onClose={onClose}>
      <div className="space-y-4">
        <p className="text-sm text-[var(--tix-muted)]">
          Sign in to book <span className="font-medium text-[var(--tix-text)]">{event.name}</span>.
          You will come straight back to it, and seats are checked again before you confirm.
        </p>
        <Link href={loginUrlFor('/login', event.id)} className={primary}>
          Log in
        </Link>
        <Link href={loginUrlFor('/register', event.id)} className={secondary}>
          Create account
        </Link>
      </div>
    </Dialog>
  );
}
