import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { HomeHero } from '@/features/home/home-hero';
import { renderApp, seedSession } from './helpers';

describe('HomeHero', () => {
  it('invites visitors to create an account or log in', () => {
    seedSession(null);
    renderApp(<HomeHero />);

    expect(
      screen.getByRole('heading', { level: 1, name: /find an event.*reserve your seats/i }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Create account' })).toHaveAttribute(
      'href',
      '/register',
    );
    expect(screen.getByRole('link', { name: 'Log in' })).toHaveAttribute('href', '/login');
    expect(screen.queryByRole('link', { name: 'Browse events' })).not.toBeInTheDocument();
  });

  it('sends signed-in customers straight to events and bookings', () => {
    seedSession('CUSTOMER');
    renderApp(<HomeHero />);

    expect(screen.getByRole('link', { name: 'Browse events' })).toHaveAttribute('href', '/events');
    expect(screen.getByRole('link', { name: 'My bookings' })).toHaveAttribute('href', '/bookings');
    expect(screen.queryByRole('link', { name: 'Create account' })).not.toBeInTheDocument();
  });
});
