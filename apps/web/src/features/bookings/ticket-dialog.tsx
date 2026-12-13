'use client';

import { Printer } from 'lucide-react';
import type { BookingResponse } from '@tixcraft/contracts';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { useState } from 'react';
import { StatusBadge } from '@/components/ui/status-badge';
import { timeUntil } from '@/lib/discovery';
import { formatDateTime, formatInr } from '@/lib/format';

interface TicketDialogProps {
  booking: BookingResponse;
  onClose: () => void;
}

/** The booking id is the unique reference: it is what support or the venue can look up. */
export function TicketDialog({ booking, onClose }: TicketDialogProps) {
  const { event } = booking;
  const [now] = useState(() => new Date());
  const cancelled = booking.status === 'CANCELLED';
  return (
    <Dialog title="Your ticket" onClose={onClose}>
      <div data-ticket-print className="space-y-5">
        <div>
          <p className="text-sm text-[var(--tix-muted)]">{event?.venue}</p>
          <p
            className="mt-1 text-2xl leading-tight font-semibold"
            style={{ fontFamily: 'var(--tix-font-display)' }}
          >
            {event?.name}
          </p>
          {event && <p className="mt-1 text-sm">{formatDateTime(event.startsAt)}</p>}
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <StatusBadge tone={cancelled ? 'muted' : 'success'}>
              {cancelled ? 'Cancelled' : 'Confirmed'}
            </StatusBadge>
            {event && !cancelled && (
              <span className="text-sm font-medium text-[var(--tix-primary-text)]">
                {timeUntil(event.startsAt, now)}
              </span>
            )}
          </div>
        </div>

        <dl className="grid grid-cols-2 gap-4 text-sm">
          <div>
            <dt className="text-[var(--tix-muted)]">Tickets</dt>
            <dd className="font-medium">
              {booking.ticketCount} {booking.ticketCount === 1 ? 'ticket' : 'tickets'}
            </dd>
          </div>
          <div>
            <dt className="text-[var(--tix-muted)]">Total at booking</dt>
            <dd className="font-medium">{formatInr(booking.totalPriceMinor)}</dd>
          </div>
        </dl>

        <div className="tix-tear" />

        <div>
          <p className="text-sm text-[var(--tix-muted)]">Booking reference</p>
          <p className="font-mono text-sm font-medium break-all">{booking.id}</p>
          <p className="mt-2 text-xs text-[var(--tix-muted)]">
            Quote this reference if you need help with the booking. It is a reference, not a
            scannable entry code.
          </p>
        </div>
      </div>

      <div className="mt-6 flex flex-wrap gap-2 print:hidden">
        <Button onClick={() => window.print()}>
          <Printer className="size-4" aria-hidden="true" />
          Print ticket
        </Button>
        <Button variant="secondary" onClick={onClose}>
          Close
        </Button>
      </div>
    </Dialog>
  );
}
