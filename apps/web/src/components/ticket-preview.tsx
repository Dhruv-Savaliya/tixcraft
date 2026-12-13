/** Decorative preview of what a booking looks like. Fictional data; hidden from assistive tech. */
export function TicketPreview() {
  return (
    <div
      aria-hidden="true"
      className="tix-ticket mx-auto w-full max-w-sm shadow-sm [--tix-tear:72%]"
    >
      <div className="space-y-5 p-6">
        <div>
          <p className="mb-2 text-xs font-semibold tracking-wide text-[var(--tix-primary-text)] uppercase">
            Sample ticket
          </p>
          <p className="text-sm text-[var(--tix-muted)]">Conference · Ahmedabad</p>
          <p
            className="mt-1 text-2xl leading-tight font-semibold"
            style={{ fontFamily: 'var(--tix-font-display)' }}
          >
            Product Design Summit
          </p>
        </div>
        <dl className="grid grid-cols-2 gap-4 text-sm">
          <div>
            <dt className="text-[var(--tix-muted)]">Starts</dt>
            <dd className="font-medium">15 Jan, 5:30 pm IST</dd>
          </div>
          <div>
            <dt className="text-[var(--tix-muted)]">Tickets</dt>
            <dd className="font-medium">2 × ₹500.00</dd>
          </div>
        </dl>
      </div>
      <div className="tix-tear mx-5" />
      <div className="flex items-center justify-between p-6 pt-5">
        <span className="rounded-full bg-[var(--tix-tint)] px-3 py-1 text-sm font-medium text-[var(--tix-primary-text)]">
          Confirmed
        </span>
        <span className="text-xl font-semibold" style={{ fontFamily: 'var(--tix-font-display)' }}>
          ₹1,000.00
        </span>
      </div>
    </div>
  );
}
