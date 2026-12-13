'use client';

import Link from 'next/link';
import { useUpcomingPreview } from '@/hooks/use-upcoming-preview';
import { uniqueCategories } from '@/lib/discovery';

/** Categories that actually have upcoming events right now. Hidden when there are none. */
export function HomeCategories() {
  const { data } = useUpcomingPreview();
  const categories = uniqueCategories(data?.items ?? []);
  if (categories.length === 0) return null;
  return (
    <section aria-labelledby="cats" className="space-y-5">
      <h2
        id="cats"
        className="text-4xl font-extrabold tracking-tight sm:text-5xl"
        style={{ fontFamily: 'var(--tix-font-display)' }}
      >
        What&apos;s on
      </h2>
      <ul className="flex flex-wrap gap-3">
        {categories.map((category) => (
          <li key={category}>
            <Link
              href="/events"
              className="inline-flex min-h-12 items-center rounded-full border border-[var(--tix-border)] bg-[var(--tix-surface)] px-6 text-lg font-semibold capitalize transition-colors hover:border-[var(--tix-primary)] hover:bg-[var(--tix-primary)] hover:text-[var(--tix-on-primary)]"
            >
              {category}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function HomeCta() {
  return (
    <section
      aria-label="Get started"
      className="rounded-[2rem] bg-[var(--tix-primary)] px-6 py-14 text-[var(--tix-on-primary)] sm:px-12"
    >
      <h2
        className="max-w-3xl text-4xl leading-[0.95] font-extrabold tracking-tight uppercase sm:text-6xl"
        style={{ fontFamily: 'var(--tix-font-display)' }}
      >
        Your next night out is already on the list.
      </h2>
      <Link
        href="/events"
        className="mt-8 inline-flex min-h-14 items-center rounded-full bg-[#09090b] px-8 text-base font-bold text-[#fafafa] transition-transform hover:scale-[1.03]"
      >
        Explore events
      </Link>
    </section>
  );
}
