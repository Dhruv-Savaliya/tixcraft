'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import type { BookingResponse, EventResponse } from '@tixcraft/contracts';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { useAuth } from '@/lib/auth';
import { errorMessage } from '@/lib/authed-request';
import { formatInr } from '@/lib/format';
import { bookEvent } from '@/services/events';

interface BookingDialogProps {
  event: EventResponse;
  onClose: () => void;
  onBooked: (booking: BookingResponse) => void;
}

export function BookingDialog({ event, onClose, onBooked }: BookingDialogProps) {
  const { token } = useAuth();
  const queryClient = useQueryClient();
  const [quantity, setQuantity] = useState('1');
  const [validation, setValidation] = useState<string>();

  const valid = /^\d+$/.test(quantity) ? Number(quantity) : null;
  const total = valid && valid >= 1 ? valid * event.ticketPriceMinor : null;

  const mutation = useMutation({
    mutationFn: (tickets: number) => bookEvent(token ?? '', event.id, tickets),
    onSuccess: onBooked,
    // Never auto-retried. On any failure re-read inventory so the UI shows current availability.
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['events'] }),
  });

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (valid === null || valid < 1 || valid > event.seatsAvailable) {
      setValidation(`Enter a whole number between 1 and ${event.seatsAvailable}`);
      return;
    }
    setValidation(undefined);
    mutation.mutate(valid);
  }

  return (
    <Dialog title={`Book ${event.name}`} onClose={onClose}>
      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        {mutation.isError && (
          <p
            role="alert"
            className="rounded-lg bg-[var(--tix-error-bg)] p-3 text-sm text-[var(--tix-error)]"
          >
            {errorMessage(mutation.error)}
          </p>
        )}
        <p className="text-sm text-[var(--tix-muted)]">
          {event.ticketPriceMinor === 0
            ? 'Free'
            : `${formatInr(event.ticketPriceMinor)} per ticket`}
          {' · '}
          {event.seatsAvailable} {event.seatsAvailable === 1 ? 'seat' : 'seats'} left
        </p>
        <Field
          label="Tickets"
          inputMode="numeric"
          value={quantity}
          error={validation}
          onChange={(e) => setQuantity(e.target.value)}
        />
        <p className="flex items-center justify-between text-sm">
          <span>Total</span>
          <span className="font-semibold">{total !== null ? formatInr(total) : '—'}</span>
        </p>
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            Close
          </Button>
          <Button type="submit" disabled={mutation.isPending}>
            {mutation.isPending ? 'Booking…' : 'Confirm booking'}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
