import type { ReactNode } from 'react';
import { TicketPreview } from '@/components/ticket-preview';

interface AuthLayoutProps {
  title: string;
  intro: string;
  children: ReactNode;
}

export function AuthLayout({ title, intro, children }: AuthLayoutProps) {
  return (
    <div className="mx-auto grid max-w-5xl items-center gap-10 py-4 lg:grid-cols-2 lg:gap-16 lg:py-10">
      <div className="mx-auto w-full max-w-md space-y-6">
        <header className="space-y-2">
          <h1 className="text-4xl font-semibold">{title}</h1>
          <p className="text-[var(--tix-muted)]">{intro}</p>
        </header>
        {children}
      </div>
      <div className="hidden lg:block">
        <TicketPreview />
        <p className="mx-auto mt-6 max-w-sm text-center text-sm text-[var(--tix-muted)]">
          Find an event, reserve your seats and cancel any time before it starts.
        </p>
      </div>
    </div>
  );
}
