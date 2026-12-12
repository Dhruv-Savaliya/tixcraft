'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import type { EventResponse } from '@tixcraft/contracts';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { useAuth } from '@/lib/auth';
import { errorMessage } from '@/lib/authed-request';
import { minorToRupees, rupeesToMinor } from '@/lib/format';
import { createEvent, updateEvent } from '@/services/events';

function toLocalInput(iso: string): string {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

interface EventFormDialogProps {
  event: EventResponse | null; // null = create
  onClose: () => void;
}

export function EventFormDialog({ event, onClose }: EventFormDialogProps) {
  const { token } = useAuth();
  const queryClient = useQueryClient();
  const [values, setValues] = useState({
    eventCode: event?.eventCode ?? '',
    name: event?.name ?? '',
    venue: event?.venue ?? '',
    category: event?.category ?? '',
    startsAt: event ? toLocalInput(event.startsAt) : '',
    price: event ? minorToRupees(event.ticketPriceMinor) : '',
    seats: '',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});

  const set = (key: keyof typeof values) => (e: { target: { value: string } }) =>
    setValues((prev) => ({ ...prev, [key]: e.target.value }));

  const mutation = useMutation({
    mutationFn: (payload: { details: Parameters<typeof updateEvent>[2]; seats: number | null }) =>
      event
        ? updateEvent(token ?? '', event.id, payload.details)
        : createEvent(token ?? '', { ...payload.details, seatsAvailable: payload.seats ?? 0 }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['events'] });
      onClose();
    },
  });

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    const next: Record<string, string> = {};
    const priceMinor = rupeesToMinor(values.price);
    const seats = /^\d+$/.test(values.seats) ? Number(values.seats) : null;
    if (!values.eventCode.trim()) next['eventCode'] = 'Event code is required';
    if (!values.name.trim()) next['name'] = 'Name is required';
    if (!values.venue.trim()) next['venue'] = 'Venue is required';
    if (!values.category.trim()) next['category'] = 'Category is required';
    if (!values.startsAt) next['startsAt'] = 'Start date and time is required';
    if (priceMinor === null) next['price'] = 'Enter a price like 250 or 250.50';
    if (!event && seats === null) next['seats'] = 'Enter a whole number of seats';
    setErrors(next);
    if (Object.keys(next).length > 0 || priceMinor === null) return;

    mutation.mutate({
      details: {
        eventCode: values.eventCode,
        name: values.name,
        venue: values.venue,
        category: values.category,
        startsAt: new Date(values.startsAt).toISOString(),
        ticketPriceMinor: priceMinor,
      },
      seats,
    });
  }

  return (
    <Dialog title={event ? 'Edit event' : 'New event'} onClose={onClose}>
      <form onSubmit={onSubmit} className="space-y-3" noValidate>
        {mutation.isError && (
          <p
            role="alert"
            className="rounded-lg bg-[var(--tix-error-bg)] p-3 text-sm text-[var(--tix-error)]"
          >
            {errorMessage(mutation.error)}
          </p>
        )}
        <Field
          label="Event code"
          value={values.eventCode}
          error={errors['eventCode']}
          onChange={set('eventCode')}
        />
        <Field label="Name" value={values.name} error={errors['name']} onChange={set('name')} />
        <Field label="Venue" value={values.venue} error={errors['venue']} onChange={set('venue')} />
        <Field
          label="Category"
          value={values.category}
          error={errors['category']}
          onChange={set('category')}
        />
        <Field
          label="Starts at (IST)"
          type="datetime-local"
          value={values.startsAt}
          error={errors['startsAt']}
          onChange={set('startsAt')}
        />
        <Field
          label="Price (₹)"
          inputMode="decimal"
          value={values.price}
          error={errors['price']}
          onChange={set('price')}
        />
        {!event && (
          <Field
            label="Initial seats"
            inputMode="numeric"
            value={values.seats}
            error={errors['seats']}
            onChange={set('seats')}
          />
        )}
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={mutation.isPending}>
            {mutation.isPending ? 'Saving…' : 'Save event'}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
