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
        <ol
          aria-label="How it works"
          className="tix-ticket grid sm:grid-cols-3 sm:divide-x sm:divide-dashed sm:divide-[var(--tix-border)]"
        >
          {STEPS.map(({ title, text }, i) => (
            <li key={title} className="p-6">
              <span
                aria-hidden="true"
                className="text-4xl font-semibold text-[var(--tix-primary-text)]"
                style={{ fontFamily: 'var(--tix-font-display)' }}
              >
                {i + 1}
              </span>
              <h3 className="mt-2 text-lg font-semibold">{title}</h3>
              <p className="mt-2 text-[var(--tix-muted)]">{text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="rules-heading" className="space-y-6">
        <h2 id="rules-heading" className="text-3xl font-semibold">
          Built to be fair
        </h2>
        <dl className="divide-y divide-[var(--tix-border)] border-y border-[var(--tix-border)]">
          {RULES.map(({ title, text }) => (
            <div key={title} className="grid gap-1 py-4 sm:grid-cols-[14rem_1fr] sm:gap-8">
              <dt className="font-semibold">{title}</dt>
              <dd className="max-w-prose text-[var(--tix-muted)]">{text}</dd>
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
