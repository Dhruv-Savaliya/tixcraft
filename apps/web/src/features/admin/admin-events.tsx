'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import type { EventResponse } from '@tixcraft/contracts';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { ErrorNotice } from '@/components/ui/error-notice';
import { Field } from '@/components/ui/field';
import { Skeleton } from '@/components/ui/skeleton';
import { useRequireAuth } from '@/lib/auth';
import { errorMessage } from '@/lib/authed-request';
import { formatDateTime, formatInr } from '@/lib/format';
import { LoadMore } from '@/components/ui/load-more';
import { usePagedQuery } from '@/hooks/use-paged-query';
import { addSeats, deleteEvent, listEvents } from '@/services/events';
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

  const refresh = () => queryClient.invalidateQueries({ queryKey: ['events'] });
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
      <div role="alert" className="rounded-2xl border border-red-300 bg-red-50 p-6 text-[#B91C1C]">
        <h1 className="text-xl font-semibold">Access denied</h1>
        <p className="text-sm">Only administrators can manage events.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-bold tracking-tight">Manage events</h1>
        <Button onClick={() => setModal({ kind: 'form', event: null })}>New event</Button>
      </div>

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
        <p className="rounded-2xl border border-dashed border-[var(--tix-border)] p-8 text-center text-[var(--tix-muted)]">
          No upcoming events. Create one to get started.
        </p>
      )}

      {query.items && query.items.length > 0 && (
        <div className="overflow-x-auto rounded-2xl border border-[var(--tix-border)] bg-[var(--tix-surface)]">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[var(--tix-border)] text-[var(--tix-muted)]">
              <tr>
                <th className="p-3">Code</th>
                <th className="p-3">Event</th>
                <th className="p-3">Starts</th>
                <th className="p-3">Price</th>
                <th className="p-3">Seats</th>
                <th className="p-3">Actions</th>
              </tr>
            </thead>
            <tbody>
              {query.items.map((event) => (
                <tr key={event.id} className="border-b border-[var(--tix-border)] last:border-0">
                  <td className="p-3">{event.eventCode}</td>
                  <td className="p-3">
                    <span className="font-medium">{event.name}</span>
                    <span className="block text-xs text-[var(--tix-muted)]">{event.venue}</span>
                  </td>
                  <td className="p-3">{formatDateTime(event.startsAt)}</td>
                  <td className="p-3">{formatInr(event.ticketPriceMinor)}</td>
                  <td className="p-3">{event.seatsAvailable}</td>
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
