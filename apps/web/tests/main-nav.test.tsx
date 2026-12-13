import { screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { MainNav } from '@/components/layout/main-nav';
import { pathname, renderApp, seedSession } from './helpers';

describe('MainNav', () => {
  beforeEach(() => {
    pathname.mockReturnValue('/');
  });

  it('marks the current page with aria-current and no other link', () => {
    seedSession('CUSTOMER');
    pathname.mockReturnValue('/events');
    renderApp(<MainNav />);

    expect(screen.getByRole('link', { name: 'Events' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'My bookings' })).not.toHaveAttribute('aria-current');
  });

  it('keeps a section active on nested routes', () => {
    seedSession('ADMIN');
    pathname.mockReturnValue('/admin/events');
    renderApp(<MainNav />);

    expect(screen.getByRole('link', { name: 'Admin' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'Events' })).not.toHaveAttribute('aria-current');
  });

  it('shows only Log in and Create account to visitors, and Admin only to admins', () => {
    seedSession(null);
    renderApp(<MainNav />);
    expect(screen.getByRole('link', { name: 'Log in' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Create account' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Events' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Admin' })).not.toBeInTheDocument();
  });

  it('links Status to the status page and does not mark it active on the home page', () => {
    seedSession(null);
    renderApp(<MainNav />);

    const status = screen.getByRole('link', { name: 'Status' });
    expect(status).toHaveAttribute('href', '/status');
    expect(status).not.toHaveAttribute('aria-current');
  });
});
