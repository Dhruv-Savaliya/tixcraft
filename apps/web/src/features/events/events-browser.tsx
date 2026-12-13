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
import { useMediaQuery } from '@/hooks/use-media-query';
import { Dialog } from '@/components/ui/dialog';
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

type FormState = typeof EMPTY_FORM;
type SetField = (key: keyof FormState) => (e: { target: { value: string } }) => void;

function ExtraFilters({ form, set }: { form: FormState; set: SetField }) {
  return (
    <>
      <Field label="Venue" value={form.venue} onChange={set('venue')} />
      <Field label="Category" value={form.category} onChange={set('category')} />
      <Field label="From" type="datetime-local" value={form.dateFrom} onChange={set('dateFrom')} />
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
    </>
  );
}

export function EventsBrowser() {
  const { token } = useRequireAuth();
  const [form, setForm] = useState(EMPTY_FORM);
  const [applied, setApplied] = useState<EventFilters>({});
  const [booking, setBooking] = useState<EventResponse | null>(null);
  const [confirmation, setConfirmation] = useState<string | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const mobile = useMediaQuery('(max-width: 639px)');
  const activeFilters = Object.keys(applied).length;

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
      <header className="space-y-1">
        <h1 className="text-4xl font-semibold">Upcoming events</h1>
        <p className="text-[var(--tix-muted)]">Times are shown in IST. Prices are per ticket.</p>
      </header>

      <form
        onSubmit={onSearch}
        aria-label="Search events"
        className="space-y-4 rounded-2xl border border-[var(--tix-border)] bg-[var(--tix-surface)] p-4 sm:p-5"
      >
        <div className="grid items-end gap-3 sm:grid-cols-[1fr_auto]">
          <Field label="Name" value={form.name} onChange={set('name')} />
          <div className="flex gap-2">
            <Button type="submit" className="flex-1 sm:flex-none">
              Search
            </Button>
            <Button variant="secondary" onClick={onClear}>
              Clear
            </Button>
          </div>
        </div>
        {mobile ? (
          <Button variant="secondary" onClick={() => setDrawerOpen(true)}>
            {activeFilters > 0 ? `Filters (${activeFilters})` : 'Filters'}
          </Button>
        ) : (
          <details className="group">
            <summary className="inline-flex min-h-10 cursor-pointer items-center rounded-lg px-1 text-sm font-medium text-[var(--tix-primary)] marker:content-none">
              <span className="group-open:hidden">More filters</span>
              <span className="hidden group-open:inline">Fewer filters</span>
            </summary>
            <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <ExtraFilters form={form} set={set} />
            </div>
          </details>
        )}
      </form>

      {drawerOpen && (
        <Dialog title="Filters" onClose={() => setDrawerOpen(false)}>
          <div className="space-y-4">
            <div className="grid gap-3">
              <Field label="Name" value={form.name} onChange={set('name')} />
              <ExtraFilters form={form} set={set} />
            </div>
            <div className="flex gap-2">
              <Button
                className="flex-1"
                onClick={() => {
                  setApplied(toFilters(form));
                  setDrawerOpen(false);
                }}
              >
                Show results
              </Button>
              <Button
                variant="secondary"
                onClick={() => {
                  onClear();
                  setDrawerOpen(false);
                }}
              >
                Clear filters
              </Button>
            </div>
          </div>
        </Dialog>
      )}

      {confirmation && (
        <p
          role="status"
          className="rounded-lg bg-[var(--tix-tint)] p-3 text-sm font-medium text-[var(--tix-success)]"
        >
          {confirmation}
        </p>
      )}

      {query.isPending && (
        <div
          className="grid min-h-[70dvh] content-start gap-4 sm:grid-cols-2 lg:grid-cols-3"
          aria-busy="true"
        >
          <Skeleton className="h-56" />
          <Skeleton className="h-56" />
          <Skeleton className="h-56" />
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
        <div className="rounded-2xl border border-dashed border-[var(--tix-border)] p-10 text-center">
          <p className="text-lg font-semibold">No events found</p>
          <p className="mt-1 text-[var(--tix-muted)]">
            Try clearing the filters or searching a different name.
          </p>
        </div>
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
