import type { ReactNode } from 'react';
import { TicketPreview } from '@/components/ticket-preview';

interface AuthLayoutProps {
  title: string;
  intro: string;
  children: ReactNode;
}

/** Split screen: a quiet form on the left, a stage-lit ticket on the right (large screens only). */
export function AuthLayout({ title, intro, children }: AuthLayoutProps) {
  return (
    <div className="mx-auto grid max-w-6xl gap-8 py-2 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:gap-0 lg:overflow-hidden lg:rounded-2xl lg:border lg:border-[var(--tix-border)] lg:py-0">
      <div className="mx-auto flex w-full max-w-md flex-col justify-center space-y-6 lg:max-w-none lg:px-14 lg:py-14">
        <header className="space-y-2">
          <h1 className="text-4xl font-semibold">{title}</h1>
          <p className="text-[var(--tix-muted)]">{intro}</p>
        </header>
        {children}
      </div>
      <aside
        aria-hidden="true"
        className="relative hidden min-h-[620px] items-center justify-center overflow-hidden bg-[#130a22] lg:flex"
        style={{
          backgroundImage:
            'radial-gradient(ellipse 60% 55% at 28% 0%, rgba(167,139,250,.55), transparent 70%), radial-gradient(ellipse 55% 50% at 82% 8%, rgba(109,40,217,.6), transparent 70%), conic-gradient(from 200deg at 50% -10%, transparent 0 40%, rgba(255,255,255,.06) 46%, transparent 52% 100%)',
        }}
      >
        <div className="w-full max-w-sm px-6">
          <TicketPreview />
          <p className="mt-8 text-center text-sm text-white/70">
            Find an event, reserve your seats and cancel any time before it starts.
          </p>
        </div>
      </aside>
    </div>
  );
}
