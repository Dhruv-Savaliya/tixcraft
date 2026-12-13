'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { CalendarClock, MapPin } from 'lucide-react';
import type { BookingResponse, EventResponse } from '@tixcraft/contracts';
import { CategoryArt } from '@/components/category-art';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { ApiClientError } from '@/lib/api-client';
import { useAuth } from '@/lib/auth';
import { errorMessage } from '@/lib/authed-request';
import { timeUntil } from '@/lib/discovery';
import { formatDateTime, formatInr } from '@/lib/format';
import { bookEvent } from '@/services/events';

interface BookingDialogProps {
  event: EventResponse;
  /** False when the seat count is from a saved snapshot: the server decides availability. */
  seatsKnown?: boolean;
  onClose: () => void;
  onBooked: (booking: BookingResponse) => void;
}

/**
 * The request may have reached the database even though no answer came back (dropped connection,
 * timeout, gateway error). Only then is the outcome unknown; any other error is a definite "no".
 */
function outcomeUnknown(error: unknown): boolean {
  return (
    error instanceof ApiClientError &&
    (error.statusCode === 0 ||
      error.statusCode === 502 ||
      error.statusCode === 503 ||
      error.statusCode === 504)
  );
}

export function BookingDialog({ event, seatsKnown = true, onClose, onBooked }: BookingDialogProps) {
  const { token } = useAuth();
  const queryClient = useQueryClient();
  const [quantity, setQuantity] = useState('1');
  const [validation, setValidation] = useState<string>();
  const [now] = useState(() => new Date());

  const valid = /^\d+$/.test(quantity) ? Number(quantity) : null;
  const total = valid && valid >= 1 ? valid * event.ticketPriceMinor : null;

  const mutation = useMutation({
    mutationFn: (tickets: number) => bookEvent(token ?? '', event.id, tickets),
    onSuccess: onBooked,
    // Never auto-retried. On any failure re-read inventory so the UI shows current availability.
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['events'] }),
  });
  const unknown = mutation.isError && outcomeUnknown(mutation.error);

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (mutation.isPending || unknown) return;
    if (valid === null || valid < 1 || (seatsKnown && valid > event.seatsAvailable)) {
      setValidation(
        seatsKnown
          ? `Enter a whole number between 1 and ${event.seatsAvailable}`
          : 'Enter a whole number of 1 or more',
      );
      return;
    }
    setValidation(undefined);
    mutation.mutate(valid);
  }

  return (
    <Dialog title={`Book ${event.name}`} onClose={onClose}>
      <form onSubmit={onSubmit} className="space-y-5" noValidate>
        <div className="overflow-hidden rounded-xl border border-[var(--tix-border)]">
          <CategoryArt category={event.category} variant={event.id} className="h-14" />
          <div className="space-y-1.5 p-4">
            <p className="text-lg leading-snug font-semibold">{event.name}</p>
            <p className="flex items-center gap-2 text-sm text-[var(--tix-muted)]">
              <MapPin className="size-4 shrink-0" aria-hidden="true" />
              {event.venue}
            </p>
            <p className="flex items-center gap-2 text-sm text-[var(--tix-muted)]">
              <CalendarClock className="size-4 shrink-0" aria-hidden="true" />
              {formatDateTime(event.startsAt)}
            </p>
            <p className="text-sm font-medium text-[var(--tix-primary-text)]">
              {timeUntil(event.startsAt, now)}
            </p>
          </div>
        </div>

        {mutation.isError && (
          <div
            role="alert"
            className="rounded-lg bg-[var(--tix-error-bg)] p-3 text-sm text-[var(--tix-error)]"
          >
            {unknown ? (
              <>
                <p className="font-medium">We could not confirm your booking.</p>
                <p className="mt-1">
                  It may or may not have gone through. Please check{' '}
                  <Link href="/bookings" className="font-medium underline underline-offset-2">
                    My bookings
                  </Link>{' '}
                  before trying again, so you are not charged twice for the same seats.
                </p>
              </>
            ) : (
              errorMessage(mutation.error)
            )}
          </div>
        )}

        <dl className="grid grid-cols-2 gap-3 text-sm">
          <div>
            <dt className="text-[var(--tix-muted)]">Price</dt>
            <dd className="font-medium">
              {event.ticketPriceMinor === 0
                ? 'Free'
                : `${formatInr(event.ticketPriceMinor)} per ticket`}
            </dd>
          </div>
          <div>
            <dt className="text-[var(--tix-muted)]">Availability</dt>
            <dd className="font-medium">
              {seatsKnown
                ? `${event.seatsAvailable} ${event.seatsAvailable === 1 ? 'seat' : 'seats'} left`
                : 'Checked when you confirm'}
            </dd>
          </div>
        </dl>

        <Field
          label="Tickets"
          inputMode="numeric"
          value={quantity}
          error={validation}
          onChange={(e) => setQuantity(e.target.value)}
        />

        <div className="flex items-center justify-between rounded-lg bg-[var(--tix-tint)] px-4 py-3">
          <span className="text-sm">Total at booking</span>
          <span className="text-xl font-semibold" style={{ fontFamily: 'var(--tix-font-display)' }}>
            {total !== null ? formatInr(total) : '—'}
          </span>
        </div>

        <p className="text-sm text-[var(--tix-muted)]">
          You can cancel any time before the event starts, and the seats go back on sale. Seats come
          off sale only when you confirm.
        </p>

        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            Close
          </Button>
          {!unknown && (
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending ? 'Booking…' : 'Confirm booking'}
            </Button>
          )}
        </div>
      </form>
    </Dialog>
  );
}
