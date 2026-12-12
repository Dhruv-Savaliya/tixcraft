'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import type { BookingResponse } from '@tixcraft/contracts';
import { Button } from '@/components/ui/button';
import { ErrorNotice } from '@/components/ui/error-notice';
import { LoadMore } from '@/components/ui/load-more';
import { Skeleton } from '@/components/ui/skeleton';
import { StatusBadge } from '@/components/ui/status-badge';
import { usePagedQuery } from '@/hooks/use-paged-query';
import { useRequireAuth } from '@/lib/auth';
import { errorMessage } from '@/lib/authed-request';
import { formatDateTime, formatInr } from '@/lib/format';
import { cancelBooking, listMyBookings } from '@/services/bookings';

export function BookingList() {
  const { token } = useRequireAuth();
  const queryClient = useQueryClient();
  const [confirming, setConfirming] = useState<string | null>(null);

  const query = usePagedQuery({
    queryKey: ['bookings', 'me'],
    fetchPage: (cursor) => listMyBookings(token ?? '', cursor),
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

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold tracking-tight">My bookings</h1>

      {cancel.isError && (
        <p
          role="alert"
          className="rounded-lg bg-[var(--tix-error-bg)] p-3 text-sm text-[var(--tix-error)]"
        >
          {errorMessage(cancel.error)}
        </p>
      )}
      {query.isPending && token && <Skeleton className="h-32" />}
      {query.isError && (
        <ErrorNotice
          title="Could not load bookings"
          message={errorMessage(query.error)}
          onRetry={() => void query.refetch()}
          retrying={query.isFetching}
        />
      )}
      {query.items?.length === 0 && (
        <p className="rounded-2xl border border-dashed border-[var(--tix-border)] p-8 text-center text-[var(--tix-muted)]">
          No bookings yet. Browse upcoming events to get started.
        </p>
      )}

      <ul className="space-y-4">
        {query.items?.map((booking) => (
          <li
            key={booking.id}
            className="space-y-3 rounded-2xl border border-[var(--tix-border)] bg-[var(--tix-surface)] p-5"
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h2 className="text-lg font-semibold">{booking.event?.name}</h2>
                <p className="text-sm text-[var(--tix-muted)]">
                  {booking.event?.venue} · {booking.event && formatDateTime(booking.event.startsAt)}
                </p>
              </div>
              <StatusBadge tone={booking.status === 'CONFIRMED' ? 'success' : 'error'}>
                {booking.status === 'CONFIRMED' ? 'Confirmed' : 'Cancelled'}
              </StatusBadge>
            </div>
            <dl className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-3">
              <div>
                <dt className="text-[var(--tix-muted)]">Tickets</dt>
                <dd className="font-medium">{booking.ticketCount}</dd>
              </div>
              <div>
                <dt className="text-[var(--tix-muted)]">Total paid at booking</dt>
                <dd className="font-medium">{formatInr(booking.totalPriceMinor)}</dd>
              </div>
              <div>
                <dt className="text-[var(--tix-muted)]">Booked</dt>
                <dd className="font-medium">{formatDateTime(booking.bookedAt)}</dd>
              </div>
            </dl>
            {canCancel(booking) &&
              (confirming === booking.id ? (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm">Release these seats?</span>
                  <Button disabled={cancel.isPending} onClick={() => cancel.mutate(booking.id)}>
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
              ))}
          </li>
        ))}
      </ul>
      <LoadMore hasMore={query.hasMore} loading={query.loadingMore} onClick={query.loadMore} />
    </div>
  );
}
