import { Ticket } from 'lucide-react';
import Link from 'next/link';

/** The one Tixcraft mark, shared by the public bar, the dashboard and auth pages. */
export function BrandLogo({ compact = false }: { compact?: boolean }) {
  return (
    <Link href="/" className="flex items-center gap-2.5 rounded-lg" aria-label="Tixcraft home">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-[var(--tix-primary)] text-[var(--tix-on-primary)]">
        <Ticket className="size-5 -rotate-12" aria-hidden="true" />
      </span>
      {!compact && (
        <span
          className="text-lg font-bold tracking-tight"
          style={{ fontFamily: 'var(--tix-font-display)' }}
        >
          Tixcraft
        </span>
      )}
    </Link>
  );
}
