import { Faq } from './faq';

const STEPS = [
  {
    title: 'Browse',
    text: 'Search upcoming events by name or code and see how many seats are left.',
  },
  { title: 'Book', text: 'Choose how many seats you need. Your booking is confirmed on the spot.' },
  {
    title: 'Cancel if plans change',
    text: 'Cancel before the event starts and the seats are released.',
  },
];

const RULES = [
  {
    title: 'No double-booking',
    text: 'Seats are locked while a booking is made, so an event never sells more than it has.',
  },
  {
    title: 'Clear prices',
    text: 'Every price is in INR and the total is shown before you confirm.',
  },
  {
    title: 'Times in IST',
    text: 'Event times are shown in Indian Standard Time and labelled as such.',
  },
];

export function HomeSections() {
  return (
    <>
      <section aria-labelledby="how-heading" className="space-y-6">
        <h2 id="how-heading" className="text-3xl font-semibold">
          How it works
        </h2>
        <ol aria-label="How it works" className="grid gap-4 sm:grid-cols-3">
          {STEPS.map(({ title, text }) => (
            <li
              key={title}
              className="tix-ticket rounded-xl border border-[var(--tix-border)] bg-[var(--tix-surface)] p-5"
            >
              <h3 className="text-lg font-semibold">{title}</h3>
              <p className="mt-2 text-[var(--tix-muted)]">{text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="rules-heading" className="space-y-6">
        <h2 id="rules-heading" className="text-3xl font-semibold">
          Built to be fair
        </h2>
        <dl className="grid gap-4 sm:grid-cols-3">
          {RULES.map(({ title, text }) => (
            <div key={title} className="rounded-xl bg-[var(--tix-tint)] p-5">
              <dt className="font-semibold">{title}</dt>
              <dd className="mt-2 text-[var(--tix-muted)]">{text}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section aria-labelledby="faq-heading" className="space-y-6">
        <h2 id="faq-heading" className="text-3xl font-semibold">
          Frequently asked questions
        </h2>
        <Faq />
      </section>
    </>
  );
}
