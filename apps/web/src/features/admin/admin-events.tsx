'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import type { EventResponse } from '@tixcraft/contracts';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { ErrorNotice } from '@/components/ui/error-notice';
import { Field } from '@/components/ui/field';
import { StatusBadge } from '@/components/ui/status-badge';
import { Skeleton } from '@/components/ui/skeleton';
import { useRequireAuth } from '@/lib/auth';
import { errorMessage } from '@/lib/authed-request';
import { formatDateTime, formatInr } from '@/lib/format';
import { LoadMore } from '@/components/ui/load-more';
import { usePagedQuery } from '@/hooks/use-paged-query';
import { addSeats, deleteEvent, listEvents } from '@/services/events';
import { AdminStats } from './admin-stats';
import { EventFormDialog } from './event-form-dialog';

type Modal =
  | { kind: 'form'; event: EventResponse | null }
  | { kind: 'seats'; event: EventResponse }
  | { kind: 'delete'; event: EventResponse }
  | null;

export function AdminEvents() {
  const { token, user, ready } = useRequireAuth();
  const queryClient = useQueryClient();
  const [modal, setModal] = useState<Modal>(null);
  const [seats, setSeats] = useState('');
  const [seatsError, setSeatsError] = useState<string>();
  const isAdmin = user?.role === 'ADMIN';

  const query = usePagedQuery({
    queryKey: ['events', 'admin'],
    fetchPage: (cursor) => listEvents(token ?? '', {}, cursor),
    enabled: Boolean(token) && isAdmin,
  });

  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ['events'] }),
      queryClient.invalidateQueries({ queryKey: ['admin', 'stats'] }),
    ]);
  const close = () => {
    setModal(null);
    setSeats('');
    setSeatsError(undefined);
  };

  const seatsMutation = useMutation({
    mutationFn: ({ id, count }: { id: string; count: number }) => addSeats(token ?? '', id, count),
    onSuccess: async () => {
      await refresh();
      close();
    },
  });
  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteEvent(token ?? '', id),
    onSuccess: async () => {
      await refresh();
      close();
    },
  });

  function onAddSeats(e: FormEvent, event: EventResponse) {
    e.preventDefault();
    if (!/^\d+$/.test(seats) || Number(seats) < 1) {
      setSeatsError('Enter a whole number of at least 1');
      return;
    }
    setSeatsError(undefined);
    seatsMutation.mutate({ id: event.id, count: Number(seats) });
  }

  if (!ready) {
    return <Skeleton className="h-32" />;
  }
  if (!isAdmin) {
    return (
      <div
        role="alert"
        className="rounded-2xl border border-[var(--tix-error)]/30 bg-[var(--tix-error-bg)] p-6 text-[var(--tix-error)]"
      >
        <h1 className="text-2xl font-semibold">Access denied</h1>
        <p className="mt-1 text-sm">Only administrators can manage events.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div className="space-y-1">
          <h1 className="text-4xl font-semibold">Manage events</h1>
          <p className="text-[var(--tix-muted)]">
            Create and edit events, add seats, or remove an event from sale. Bookings are kept.
          </p>
        </div>
        <Button onClick={() => setModal({ kind: 'form', event: null })}>New event</Button>
      </header>

      <AdminStats />

      {query.isPending && <Skeleton className="h-32" />}
      {query.isError && (
        <ErrorNotice
          title="Could not load events"
          message={errorMessage(query.error)}
          onRetry={() => void query.refetch()}
          retrying={query.isFetching}
        />
      )}
      {query.items?.length === 0 && (
        <div className="rounded-2xl border border-dashed border-[var(--tix-border)] p-10 text-center">
          <p className="text-lg font-semibold">No upcoming events</p>
          <p className="mt-1 text-[var(--tix-muted)]">Create an event to open it for booking.</p>
        </div>
      )}

      {query.items && query.items.length > 0 && (
        <div className="overflow-x-auto rounded-2xl border border-[var(--tix-border)] bg-[var(--tix-surface)]">
          <table className="w-full text-left md:min-w-[44rem] text-sm">
            <thead className="border-b border-[var(--tix-border)] bg-[var(--tix-tint)] text-[var(--tix-muted)]">
              <tr>
                <th className="hidden p-3 md:table-cell">Code</th>
                <th className="p-3">Event</th>
                <th className="hidden p-3 md:table-cell">Starts</th>
                <th className="p-3">Price</th>
                <th className="p-3">Seats</th>
                <th className="p-3">Actions</th>
              </tr>
            </thead>
            <tbody>
              {query.items.map((event) => (
                <tr key={event.id} className="border-b border-[var(--tix-border)] last:border-0">
                  <td className="hidden p-3 text-[var(--tix-muted)] md:table-cell">
                    {event.eventCode}
                  </td>
                  <td className="p-3">
                    <span className="font-medium">{event.name}</span>
                    <span className="block text-xs text-[var(--tix-muted)]">{event.venue}</span>
                    <span className="block text-xs text-[var(--tix-muted)] md:hidden">
                      {formatDateTime(event.startsAt)}
                    </span>
                  </td>
                  <td className="hidden p-3 md:table-cell">{formatDateTime(event.startsAt)}</td>
                  <td className="p-3">{formatInr(event.ticketPriceMinor)}</td>
                  <td className="p-3">
                    <span>{event.seatsAvailable}</span>
                    {event.seatsAvailable === 0 ? (
                      <StatusBadge tone="muted" className="ml-2">
                        Sold out
                      </StatusBadge>
                    ) : (
                      event.seatsAvailable <= 5 && (
                        <span className="ml-2 rounded bg-[var(--tix-marquee-bg)] px-1.5 text-xs font-medium text-[var(--tix-marquee)]">
                          Low
                        </span>
                      )
                    )}
                  </td>
                  <td className="p-3">
                    <div className="flex flex-wrap gap-2">
                      <Button
                        variant="secondary"
                        aria-label={`Edit ${event.name}`}
                        onClick={() => setModal({ kind: 'form', event })}
                      >
                        Edit
                      </Button>
                      <Button
                        variant="secondary"
                        onClick={() => setModal({ kind: 'seats', event })}
                      >
                        Add seats
                      </Button>
                      <Button
                        variant="secondary"
                        aria-label={`Delete ${event.name}`}
                        onClick={() => setModal({ kind: 'delete', event })}
                      >
                        Delete
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <LoadMore hasMore={query.hasMore} loading={query.loadingMore} onClick={query.loadMore} />

      {modal?.kind === 'form' && <EventFormDialog event={modal.event} onClose={close} />}

      {modal?.kind === 'seats' && (
        <Dialog title={`Add seats to ${modal.event.name}`} onClose={close}>
          <form onSubmit={(e) => onAddSeats(e, modal.event)} className="space-y-4" noValidate>
            {seatsMutation.isError && (
              <p
                role="alert"
                className="rounded-lg bg-[var(--tix-error-bg)] p-3 text-sm text-[var(--tix-error)]"
              >
                {errorMessage(seatsMutation.error)}
              </p>
            )}
            <Field
              label="Seats to add"
              inputMode="numeric"
              value={seats}
              error={seatsError}
              onChange={(e) => setSeats(e.target.value)}
            />
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={close}>
                Close
              </Button>
              <Button type="submit" disabled={seatsMutation.isPending}>
                Add seats
              </Button>
            </div>
          </form>
        </Dialog>
      )}

      {modal?.kind === 'delete' && (
        <Dialog title={`Delete ${modal.event.name}?`} onClose={close}>
          <div className="space-y-4">
            <p className="text-sm">
              The event will be removed from discovery and can no longer be booked. Booking history
              is preserved.
            </p>
            {deleteMutation.isError && (
              <p
                role="alert"
                className="rounded-lg bg-[var(--tix-error-bg)] p-3 text-sm text-[var(--tix-error)]"
              >
                {errorMessage(deleteMutation.error)}
              </p>
            )}
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={close}>
                Keep event
              </Button>
              <Button
                disabled={deleteMutation.isPending}
                onClick={() => deleteMutation.mutate(modal.event.id)}
              >
                Confirm delete
              </Button>
            </div>
          </div>
        </Dialog>
      )}
    </div>
  );
}
