'use client';

import { useQuery } from '@tanstack/react-query';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuth } from '@/lib/auth';
import { formatInr } from '@/lib/format';
import { getAdminStats } from '@/services/admin';

/** Live numbers from the database (GET /admin/stats), not sample data. */
export function AdminStats() {
  const { token } = useAuth();
  const query = useQuery({
    queryKey: ['admin', 'stats'],
    queryFn: () => getAdminStats(token ?? ''),
    enabled: Boolean(token),
  });

  if (query.isPending) return <Skeleton className="h-24" />;
  if (query.isError || !query.data?.events) {
    return <p className="text-sm text-[var(--tix-muted)]">Statistics are unavailable right now.</p>;
  }

  const s = query.data;
  const items = [
    { label: 'Live events', value: String(s.events.total) },
    { label: 'Upcoming', value: String(s.events.upcoming) },
    { label: 'Sold out', value: String(s.events.soldOut) },
    { label: 'Confirmed bookings', value: String(s.bookings.confirmed) },
    { label: 'Cancelled bookings', value: String(s.bookings.cancelled) },
    { label: 'Tickets sold', value: String(s.ticketsSold) },
    { label: 'Revenue', value: formatInr(s.revenueMinor) },
    { label: 'Customers', value: String(s.customers) },
  ];

  return (
    <section aria-label="Overview">
      <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-[var(--tix-border)] bg-[var(--tix-border)] sm:grid-cols-4">
        {items.map(({ label, value }) => (
          <div key={label} className="bg-[var(--tix-surface)] p-4">
            <dt className="text-sm text-[var(--tix-muted)]">{label}</dt>
            <dd
              className="text-2xl font-semibold"
              style={{ fontFamily: 'var(--tix-font-display)' }}
            >
              {value}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
