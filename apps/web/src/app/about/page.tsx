import Link from 'next/link';

export const metadata = { title: 'About · Tixcraft' };

const POINTS = [
  ['Discover', 'Browse upcoming events without an account. Times are shown in IST.'],
  ['Reserve safely', 'Seats are locked while you book, so an event never sells more than it has.'],
  ['Clear pricing', 'Prices are in INR and the total is shown before you confirm.'],
  [
    'Cancel with rules you can read',
    'Cancel any time before the event starts and the seats return to sale.',
  ],
];

export default function AboutPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <header className="space-y-2">
        <h1 className="text-4xl font-semibold sm:text-5xl">About Tixcraft</h1>
        <p className="text-lg text-[var(--tix-muted)]">
          Tixcraft is an event ticket booking system built around one promise: what you see is what
          you get. No hidden totals, no invented urgency.
        </p>
      </header>
      <dl className="divide-y divide-[var(--tix-border)] border-y border-[var(--tix-border)]">
        {POINTS.map(([title, text]) => (
          <div key={title} className="grid gap-1 py-4 sm:grid-cols-[14rem_1fr] sm:gap-8">
            <dt className="font-semibold">{title}</dt>
            <dd className="text-[var(--tix-muted)]">{text}</dd>
          </div>
        ))}
      </dl>
      <Link
        href="/events"
        className="inline-flex min-h-11 items-center rounded-lg bg-[var(--tix-primary)] px-5 text-sm font-medium text-[var(--tix-on-primary)]"
      >
        Explore events
      </Link>
    </div>
  );
}
