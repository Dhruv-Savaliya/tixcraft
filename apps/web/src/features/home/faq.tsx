'use client';

import { ChevronDown } from 'lucide-react';
import { useId, useState } from 'react';
import { cn } from '@/lib/cn';

const QUESTIONS = [
  {
    q: 'Can I cancel a booking?',
    a: 'Yes, any time before the event starts. The seats go back on sale straight away. Once an event has started, its bookings can no longer be cancelled.',
  },
  {
    q: 'What happens if the event sells out while I am booking?',
    a: 'You will see a message that there are not enough seats left, and nothing is booked. The seat count is checked and reduced in one step, so two people can never take the same seat.',
  },
  {
    q: 'Do I pay on Tixcraft?',
    a: 'No. Tixcraft reserves seats and shows the total price in INR. There is no payment step.',
  },
  {
    q: 'Which time zone are event times shown in?',
    a: 'Indian Standard Time (IST). Every date on the site says so.',
  },
  {
    q: 'Who can create events?',
    a: 'Only administrator accounts. Anyone can register, but registration always creates a customer account.',
  },
  {
    q: 'How long do I stay signed in?',
    a: 'Your session renews itself quietly for up to 7 days. Logging out ends it on this device straight away.',
  },
] as const;

export function Faq() {
  const [open, setOpen] = useState<number | null>(null);
  const id = useId();

  return (
    <div className="divide-y divide-[var(--tix-border)] rounded-xl border border-[var(--tix-border)] bg-[var(--tix-surface)]">
      {QUESTIONS.map(({ q, a }, i) => {
        const isOpen = open === i;
        const panelId = `${id}-panel-${i}`;
        return (
          <div key={q}>
            <h3>
              <button
                type="button"
                aria-expanded={isOpen}
                aria-controls={panelId}
                onClick={() => setOpen(isOpen ? null : i)}
                className="flex min-h-12 w-full items-center justify-between gap-4 px-5 py-3 text-left font-medium"
              >
                {q}
                <ChevronDown
                  className={cn(
                    'size-5 shrink-0 text-[var(--tix-muted)] transition-transform',
                    isOpen && 'rotate-180',
                  )}
                  aria-hidden="true"
                />
              </button>
            </h3>
            <div id={panelId} hidden={!isOpen} className="px-5 pb-4 text-[var(--tix-muted)]">
              <p className="max-w-prose">{a}</p>
            </div>
          </div>
        );
      })}
    </div>
  );
}
