'use client';

import Link from 'next/link';
import { useMemo, useState, type FormEvent } from 'react';
import type { BookingResponse, EventResponse } from '@tixcraft/contracts';
import { Button } from '@/components/ui/button';
import { ErrorNotice } from '@/components/ui/error-notice';
import { Field } from '@/components/ui/field';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuth } from '@/lib/auth';
import { errorMessage } from '@/lib/authed-request';
import { formatInr, rupeesToMinor } from '@/lib/format';
import { LoadMore } from '@/components/ui/load-more';
import { useMediaQuery } from '@/hooks/use-media-query';
import { Dialog } from '@/components/ui/dialog';
import { usePagedQuery } from '@/hooks/use-paged-query';
import { listEvents, listPublicEvents, type EventFilters } from '@/services/events';
import { useSearchParams } from 'next/navigation';
import { AuthChoiceDialog } from './auth-choice-dialog';
import { BookingDialog } from './booking-dialog';
import { usePreferences } from '@/hooks/use-preferences';
import { recommendFor, uniqueCategories, weekendWindow } from '@/lib/discovery';
import { DiscoveryBar, NO_QUICK, type QuickState } from './discovery-bar';
import { EventCard } from './event-card';
import { Rail, RailCard, type RailEvent } from './event-rails';
import { InterestsPanel } from './interests-panel';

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

function quickToFilters(quick: QuickState, range: { from: string; to: string } | null) {
  const filters: EventFilters = {};
  if (quick.weekend && range) {
    filters.dateFrom = range.from;
    filters.dateTo = range.to;
  }
  if (quick.free) filters.maxPriceMinor = 0;
  if (quick.category) filters.category = quick.category;
  return filters;
}

interface OpenBooking {
  event: EventResponse;
  /** False for shortlist entries whose seat count was not freshly loaded. */
  seatsKnown: boolean;
}

export function EventsBrowser() {
  const { token, ready } = useAuth();
  const guest = ready && !token;
  const bookIntent = useSearchParams().get('book');
  const [intentDismissed, setIntentDismissed] = useState(false);
  const [authPrompt, setAuthPrompt] = useState<EventResponse | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formApplied, setApplied] = useState<EventFilters>({});
  const [quick, setQuick] = useState<QuickState>(NO_QUICK);
  const [range, setRange] = useState<{ from: string; to: string } | null>(null);
  const [now] = useState(() => new Date());
  const [seen, setSeen] = useState<string[]>([]);
  const preferences = usePreferences();
  const [booking, setBooking] = useState<OpenBooking | null>(null);
  const [confirmation, setConfirmation] = useState<string | null>(null);
  const [confirmedId, setConfirmedId] = useState<string | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const mobile = useMediaQuery('(max-width: 639px)');
  const applied = useMemo(
    () => ({ ...formApplied, ...quickToFilters(quick, range) }),
    [formApplied, quick, range],
  );
  const activeFilters = Object.keys(formApplied).length;
  const defaultView = Object.keys(applied).length === 0;

  const query = usePagedQuery({
    queryKey: ['events', guest ? 'public' : applied],
    fetchPage: (cursor) => (token ? listEvents(token, applied, cursor) : listPublicEvents(cursor)),
    enabled: ready,
  });

  // Remember every category seen so the chips do not vanish while a category filter is active.
  const current = uniqueCategories(query.items ?? []);
  if (current.some((category) => !seen.includes(category))) {
    setSeen([...new Set([...seen, ...current])].sort());
  }

  function onQuickChange(next: QuickState) {
    if (next.weekend && !quick.weekend) {
      const window = weekendWindow(new Date());
      setRange({ from: window.from.toISOString(), to: window.to.toISOString() });
    }
    setQuick(next);
  }

  const items = query.items ?? [];
  const intentEvent =
    token && bookIntent && !intentDismissed ? items.find((e) => e.id === bookIntent) : undefined;
  const activeBooking: OpenBooking | null =
    booking ?? (intentEvent ? { event: intentEvent, seatsKnown: true } : null);
  const isUpcoming = (e: { startsAt: string }) => new Date(e.startsAt).getTime() > now.getTime();
  const picks = recommendFor(items, preferences.prefs.categories, now);
  const savedIds = new Set(preferences.prefs.saved.map((e) => e.id));
  const saved = preferences.prefs.saved.filter(isUpcoming);
  const recent = preferences.prefs.recent.filter(isUpcoming);
  const hasPersonalData =
    preferences.prefs.categories.length +
      preferences.prefs.saved.length +
      preferences.prefs.recent.length >
    0;

  function openEvent(event: RailEvent) {
    if (!token) {
      setAuthPrompt({ ...event, seatsAvailable: event.seatsAvailable ?? 0 });
      return;
    }
    const fresh = items.find((e) => e.id === event.id);
    preferences.recordViewed(event);
    if (fresh) {
      setBooking({ event: fresh, seatsKnown: true });
    } else {
      setBooking({
        event: { ...event, seatsAvailable: event.seatsAvailable ?? 0 },
        seatsKnown: event.seatsAvailable !== undefined,
      });
    }
  }

  const set = (key: keyof typeof EMPTY_FORM) => (e: { target: { value: string } }) =>
    setForm((prev) => ({ ...prev, [key]: e.target.value }));

  function onSearch(e: FormEvent) {
    e.preventDefault();
    setApplied(toFilters(form));
  }

  function onClear() {
    setForm(EMPTY_FORM);
    setApplied({});
    setQuick(NO_QUICK);
  }

  function onBooked(result: BookingResponse) {
    setBooking(null);
    setConfirmation(
      `Booking confirmed: ${result.ticketCount} ticket${result.ticketCount === 1 ? '' : 's'} for ${formatInr(result.totalPriceMinor)}.`,
    );
    setConfirmedId(result.id);
  }

  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <h1 className="text-4xl font-semibold">Upcoming events</h1>
        <p className="text-[var(--tix-muted)]">
          Times are shown in IST. Prices are per ticket. Card artwork is illustrative per category,
          not photography of the event.
        </p>
      </header>

      {guest ? (
        <p className="rounded-xl border border-[var(--tix-border)] bg-[var(--tix-surface)] p-4 text-sm text-[var(--tix-muted)]">
          You are browsing as a guest.{' '}
          <Link href="/login" className="font-medium text-[var(--tix-primary-text)] underline">
            Log in
          </Link>{' '}
          to search, filter, save events and book.
        </p>
      ) : (
        <DiscoveryBar quick={quick} categories={seen} onChange={onQuickChange} />
      )}

      {!guest && (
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
              <summary className="inline-flex min-h-10 cursor-pointer items-center rounded-lg px-1 text-sm font-medium text-[var(--tix-primary-text)] marker:content-none">
                <span className="group-open:hidden">More filters</span>
                <span className="hidden group-open:inline">Fewer filters</span>
              </summary>
              <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <ExtraFilters form={form} set={set} />
              </div>
            </details>
          )}
        </form>
      )}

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
          {confirmation}{' '}
          {confirmedId && (
            <Link href="/bookings" className="underline underline-offset-2">
              View your ticket
            </Link>
          )}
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
      {defaultView && picks.length > 0 && (
        <Rail
          id="rail-picks"
          title="Picked for you"
          hint="Upcoming events in the categories you chose below."
        >
          {picks.slice(0, 3).map((event) => (
            <RailCard
              key={event.id}
              event={event}
              now={now}
              saved={savedIds.has(event.id)}
              onOpen={openEvent}
              onToggleSave={preferences.toggleSaved}
            />
          ))}
        </Rail>
      )}
      {defaultView && saved.length > 0 && (
        <Rail id="rail-saved" title="Saved events" hint="Seats are checked again when you book.">
          {saved.map((event) => (
            <RailCard
              key={event.id}
              event={items.find((e) => e.id === event.id) ?? event}
              now={now}
              saved
              onOpen={openEvent}
              onToggleSave={preferences.toggleSaved}
            />
          ))}
        </Rail>
      )}
      {defaultView && recent.length > 0 && (
        <Rail id="rail-recent" title="Recently viewed">
          {recent.slice(0, 3).map((event) => (
            <RailCard
              key={event.id}
              event={items.find((e) => e.id === event.id) ?? event}
              now={now}
              saved={savedIds.has(event.id)}
              onOpen={openEvent}
              onToggleSave={preferences.toggleSaved}
            />
          ))}
        </Rail>
      )}
      {!guest && (
        <InterestsPanel
          categories={seen}
          chosen={preferences.prefs.categories}
          hasAnything={hasPersonalData}
          onChange={preferences.setCategories}
          onReset={preferences.reset}
        />
      )}
      {query.items && query.items.length > 0 && (
        <h2 className="text-2xl font-semibold">
          {defaultView ? 'All upcoming events' : 'Matching events'}
        </h2>
      )}
      {query.items && query.items.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {query.items.map((event) => (
            <EventCard
              key={event.id}
              event={event}
              onBook={openEvent}
              saved={savedIds.has(event.id)}
              onToggleSave={guest ? undefined : preferences.toggleSaved}
            />
          ))}
        </div>
      )}
      <LoadMore hasMore={query.hasMore} loading={query.loadingMore} onClick={query.loadMore} />

      {authPrompt && <AuthChoiceDialog event={authPrompt} onClose={() => setAuthPrompt(null)} />}
      {activeBooking && (
        <BookingDialog
          event={activeBooking.event}
          seatsKnown={activeBooking.seatsKnown}
          onClose={() => {
            setBooking(null);
            setIntentDismissed(true);
          }}
          onBooked={onBooked}
        />
      )}
    </div>
  );
}
