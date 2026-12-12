'use client';

import { useState, type FormEvent } from 'react';
import type { BookingResponse, EventResponse } from '@tixcraft/contracts';
import { Button } from '@/components/ui/button';
import { ErrorNotice } from '@/components/ui/error-notice';
import { Field } from '@/components/ui/field';
import { Skeleton } from '@/components/ui/skeleton';
import { useRequireAuth } from '@/lib/auth';
import { errorMessage } from '@/lib/authed-request';
import { formatInr, rupeesToMinor } from '@/lib/format';
import { LoadMore } from '@/components/ui/load-more';
import { usePagedQuery } from '@/hooks/use-paged-query';
import { listEvents, type EventFilters } from '@/services/events';
import { BookingDialog } from './booking-dialog';
import { EventCard } from './event-card';

const EMPTY_FORM = {
  name: '',
  venue: '',
  category: '',
  dateFrom: '',
  dateTo: '',
  minPrice: '',
  maxPrice: '',
};

function toFilters(form: typeof EMPTY_FORM): EventFilters {
  const filters: EventFilters = {};
  if (form.name.trim()) filters.name = form.name.trim();
  if (form.venue.trim()) filters.venue = form.venue.trim();
  if (form.category.trim()) filters.category = form.category.trim();
  if (form.dateFrom) filters.dateFrom = new Date(form.dateFrom).toISOString();
  if (form.dateTo) filters.dateTo = new Date(form.dateTo).toISOString();
  const min = rupeesToMinor(form.minPrice);
  const max = rupeesToMinor(form.maxPrice);
  if (min !== null) filters.minPriceMinor = min;
  if (max !== null) filters.maxPriceMinor = max;
  return filters;
}

export function EventsBrowser() {
  const { token } = useRequireAuth();
  const [form, setForm] = useState(EMPTY_FORM);
  const [applied, setApplied] = useState<EventFilters>({});
  const [booking, setBooking] = useState<EventResponse | null>(null);
  const [confirmation, setConfirmation] = useState<string | null>(null);

  const query = usePagedQuery({
    queryKey: ['events', applied],
    fetchPage: (cursor) => listEvents(token ?? '', applied, cursor),
    enabled: Boolean(token),
  });

  const set = (key: keyof typeof EMPTY_FORM) => (e: { target: { value: string } }) =>
    setForm((prev) => ({ ...prev, [key]: e.target.value }));

  function onSearch(e: FormEvent) {
    e.preventDefault();
    setApplied(toFilters(form));
  }

  function onClear() {
    setForm(EMPTY_FORM);
    setApplied({});
  }

  function onBooked(result: BookingResponse) {
    setBooking(null);
    setConfirmation(
      `Booking confirmed: ${result.ticketCount} ticket${result.ticketCount === 1 ? '' : 's'} for ${formatInr(result.totalPriceMinor)}.`,
    );
  }

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold tracking-tight">Upcoming events</h1>

      <form
        onSubmit={onSearch}
        aria-label="Search events"
        className="grid gap-3 rounded-2xl border border-[var(--tix-border)] bg-[var(--tix-surface)] p-4 sm:grid-cols-2 lg:grid-cols-4"
      >
        <Field label="Name" value={form.name} onChange={set('name')} />
        <Field label="Venue" value={form.venue} onChange={set('venue')} />
        <Field label="Category" value={form.category} onChange={set('category')} />
        <Field
          label="From"
          type="datetime-local"
          value={form.dateFrom}
          onChange={set('dateFrom')}
        />
        <Field label="To" type="datetime-local" value={form.dateTo} onChange={set('dateTo')} />
        <Field
          label="Min price (₹)"
          inputMode="decimal"
          value={form.minPrice}
          onChange={set('minPrice')}
        />
        <Field
          label="Max price (₹)"
          inputMode="decimal"
          value={form.maxPrice}
          onChange={set('maxPrice')}
        />
        <div className="flex items-end gap-2">
          <Button type="submit">Search</Button>
          <Button variant="secondary" onClick={onClear}>
            Clear
          </Button>
        </div>
      </form>

      {confirmation && (
        <p
          role="status"
          className="rounded-lg bg-emerald-50 p-3 text-sm font-medium text-[#166534]"
        >
          {confirmation}
        </p>
      )}

      {query.isPending && token && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true">
          <Skeleton className="h-44" />
          <Skeleton className="h-44" />
          <Skeleton className="h-44" />
        </div>
      )}
      {query.isError && (
        <ErrorNotice
          title="Could not load events"
          message={errorMessage(query.error)}
          onRetry={() => void query.refetch()}
          retrying={query.isFetching}
        />
      )}
      {query.items && query.items.length === 0 && (
        <p className="rounded-2xl border border-dashed border-[var(--tix-border)] p-8 text-center text-[var(--tix-muted)]">
          No events found. Try clearing the filters.
        </p>
      )}
      {query.items && query.items.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {query.items.map((event) => (
            <EventCard key={event.id} event={event} onBook={setBooking} />
          ))}
        </div>
      )}
      <LoadMore hasMore={query.hasMore} loading={query.loadingMore} onClick={query.loadMore} />

      {booking && (
        <BookingDialog event={booking} onClose={() => setBooking(null)} onBooked={onBooked} />
      )}
    </div>
  );
}
