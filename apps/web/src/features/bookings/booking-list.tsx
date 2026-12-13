'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { CalendarPlus, Check, Copy, Ticket } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import type { BookingResponse } from '@tixcraft/contracts';
import { Button } from '@/components/ui/button';
import { ErrorNotice } from '@/components/ui/error-notice';
import { LoadMore } from '@/components/ui/load-more';
import { Skeleton } from '@/components/ui/skeleton';
import { StatusBadge } from '@/components/ui/status-badge';
import { usePagedQuery } from '@/hooks/use-paged-query';
import { downloadIcs } from '@/lib/calendar';
import { cn } from '@/lib/cn';
import { useRequireAuth } from '@/lib/auth';
import { errorMessage } from '@/lib/authed-request';
import { formatDateTime, formatInr } from '@/lib/format';
import { TicketDialog } from './ticket-dialog';
import { Segmented } from '@/components/ui/segmented';
import { cancelBooking, listMyBookings, type BookingFilter } from '@/services/bookings';

const FILTERS = [
  { value: 'ALL', label: 'All' },
  { value: 'CONFIRMED', label: 'Confirmed' },
  { value: 'CANCELLED', label: 'Cancelled' },
] as const;

export function BookingList() {
  const { token } = useRequireAuth();
  const queryClient = useQueryClient();
  const [confirming, setConfirming] = useState<string | null>(null);
  const [ticket, setTicket] = useState<BookingResponse | null>(null);
  const [filter, setFilter] = useState<BookingFilter>('ALL');
  const [copied, setCopied] = useState<string | null>(null);

  const copyReference = async (id: string) => {
    try {
      await navigator.clipboard.writeText(id);
      setCopied(id);
      setTimeout(() => setCopied((c) => (c === id ? null : c)), 2000);
    } catch {
      setCopied(null);
    }
  };

  const query = usePagedQuery({
    queryKey: ['bookings', 'me', filter],
    fetchPage: (cursor) => listMyBookings(token ?? '', cursor, filter),
    enabled: Boolean(token),
  });

  const cancel = useMutation({
    mutationFn: (id: string) => cancelBooking(token ?? '', id),
    onSettled: async () => {
      setConfirming(null);
      await queryClient.invalidateQueries({ queryKey: ['bookings'] });
      await queryClient.invalidateQueries({ queryKey: ['events'] });
    },
  });

  const canCancel = (b: BookingResponse) =>
    b.status === 'CONFIRMED' && b.event !== undefined && new Date(b.event.startsAt) > new Date();

  const canCalendar = canCancel;

  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <h1 className="text-4xl font-semibold">My bookings</h1>
        <p className="text-[var(--tix-muted)]">
          Your reservations, newest first. You can cancel any time before an event starts.
        </p>
      </header>

      <Segmented label="Filter bookings" value={filter} options={FILTERS} onChange={setFilter} />

      {cancel.isError && (
        <p
          role="alert"
          className="rounded-lg bg-[var(--tix-error-bg)] p-3 text-sm text-[var(--tix-error)]"
        >
          {errorMessage(cancel.error)}
        </p>
      )}
      {query.isPending && <Skeleton className="min-h-[70dvh]" />}
      {query.isError && (
        <ErrorNotice
          title="Could not load bookings"
          message={errorMessage(query.error)}
          onRetry={() => void query.refetch()}
          retrying={query.isFetching}
        />
      )}
      {query.items?.length === 0 && (
        <div className="rounded-2xl border border-dashed border-[var(--tix-border)] p-10 text-center">
          <p className="text-lg font-semibold">
            {filter === 'ALL' ? 'No bookings yet' : `No ${filter.toLowerCase()} bookings`}
          </p>
          <p className="mt-1 text-[var(--tix-muted)]">
            {filter === 'ALL'
              ? 'Reserve seats for an upcoming event and it will show up here.'
              : 'Switch to All to see your other bookings.'}
          </p>
          <Link
            href="/events"
            className="mt-4 inline-flex min-h-10 items-center rounded-lg bg-[var(--tix-primary)] px-4 py-2 text-sm font-medium text-[var(--tix-on-primary)] hover:bg-[var(--tix-primary-hover)]"
          >
            Browse events
          </Link>
        </div>
      )}

      <ul className="space-y-4">
        {query.items?.map((booking) => {
          const cancelled = booking.status === 'CANCELLED';
          return (
            <li
              key={booking.id}
              className={cn(
                'tix-ticket grid [--tix-tear:50%] sm:grid-cols-[1fr_auto]',
                cancelled && 'opacity-75',
              )}
            >
              <div className="space-y-1 p-5">
                <h2 className="text-xl leading-snug font-semibold">{booking.event?.name}</h2>
                <p className="text-sm text-[var(--tix-muted)]">
                  {booking.event?.venue}
                  {booking.event && ` · ${formatDateTime(booking.event.startsAt)}`}
                </p>
                <p className="pt-2 text-xs text-[var(--tix-muted)]">
                  Booked {formatDateTime(booking.bookedAt)}
                  {cancelled &&
                    booking.cancelledAt &&
                    ` · Cancelled on ${formatDateTime(booking.cancelledAt)}`}
                </p>
              </div>

              <div className="tix-tear mx-5 sm:hidden" />
              <div className="flex flex-row items-center justify-between gap-4 p-5 sm:min-w-56 sm:flex-col sm:items-end sm:justify-center sm:border-l sm:border-dashed sm:border-[var(--tix-border)]">
                <StatusBadge tone={cancelled ? 'muted' : 'success'}>
                  {cancelled ? 'Cancelled' : 'Confirmed'}
                </StatusBadge>
                <dl className="text-right">
                  <dt className="sr-only">Tickets</dt>
                  <dd className="text-sm text-[var(--tix-muted)]">
                    {booking.ticketCount} {booking.ticketCount === 1 ? 'ticket' : 'tickets'}
                  </dd>
                  <dt className="text-xs text-[var(--tix-muted)]">Total at booking</dt>
                  <dd
                    className="text-lg font-semibold"
                    style={{ fontFamily: 'var(--tix-font-display)' }}
                  >
                    {formatInr(booking.totalPriceMinor)}
                  </dd>
                </dl>
              </div>

              <div className="col-span-full flex flex-wrap items-center gap-2 border-t border-[var(--tix-border)] p-4 sm:px-5">
                <Button
                  variant="secondary"
                  aria-label="Copy booking reference"
                  onClick={() => void copyReference(booking.id)}
                >
                  {copied === booking.id ? (
                    <Check className="size-4" aria-hidden="true" />
                  ) : (
                    <Copy className="size-4" aria-hidden="true" />
                  )}
                  Copy reference
                </Button>
                {copied === booking.id && (
                  <span role="status" className="text-sm text-[var(--tix-muted)]">
                    Copied
                  </span>
                )}
                {booking.status === 'CONFIRMED' && (
                  <Button variant="secondary" onClick={() => setTicket(booking)}>
                    <Ticket className="size-4" aria-hidden="true" />
                    View ticket
                  </Button>
                )}
                {canCalendar(booking) && (
                  <Button variant="secondary" onClick={() => downloadIcs(booking)}>
                    <CalendarPlus className="size-4" aria-hidden="true" />
                    Add to calendar
                  </Button>
                )}
                {canCancel(booking) && (
                  <div className="ml-auto flex flex-wrap items-center gap-2">
                    {confirming === booking.id ? (
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm">Release these seats?</span>
                        <Button
                          disabled={cancel.isPending}
                          onClick={() => cancel.mutate(booking.id)}
                        >
                          Yes, cancel
                        </Button>
                        <Button variant="secondary" onClick={() => setConfirming(null)}>
                          Keep booking
                        </Button>
                      </div>
                    ) : (
                      <Button
                        variant="secondary"
                        onClick={() => {
                          cancel.reset();
                          setConfirming(booking.id);
                        }}
                      >
                        Cancel booking
                      </Button>
                    )}
                  </div>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      {ticket && <TicketDialog booking={ticket} onClose={() => setTicket(null)} />}
      <LoadMore hasMore={query.hasMore} loading={query.loadingMore} onClick={query.loadMore} />
    </div>
  );
}
