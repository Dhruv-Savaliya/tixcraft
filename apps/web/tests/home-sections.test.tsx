import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { Faq } from '@/features/home/faq';
import { HomeSections } from '@/features/home/home-sections';
import { SiteFooter } from '@/components/layout/site-footer';
import HomePage from '@/app/page';
import StatusPage from '@/app/status/page';
import { renderApp, seedSession } from './helpers';

describe('Faq', () => {
  it('shows every question collapsed and opens one answer at a time', async () => {
    const user = userEvent.setup();
    render(<Faq />);

    const questions = screen.getAllByRole('button');
    expect(questions.length).toBeGreaterThanOrEqual(5);
    questions.forEach((q) => expect(q).toHaveAttribute('aria-expanded', 'false'));

    await user.click(questions[0]!);
    expect(questions[0]).toHaveAttribute('aria-expanded', 'true');
    const panel = document.getElementById(questions[0]!.getAttribute('aria-controls')!);
    expect(panel).toBeVisible();

    await user.click(questions[1]!);
    expect(questions[0]).toHaveAttribute('aria-expanded', 'false');
    expect(questions[1]).toHaveAttribute('aria-expanded', 'true');
  });

  it('closes an open answer when its question is pressed again', async () => {
    const user = userEvent.setup();
    render(<Faq />);
    const first = screen.getAllByRole('button')[0]!;
    await user.click(first);
    await user.click(first);
    expect(first).toHaveAttribute('aria-expanded', 'false');
  });
});

describe('HomeSections', () => {
  it('explains the three steps and the rules the system enforces', () => {
    render(<HomeSections />);
    const steps = screen.getByRole('list', { name: /how it works/i });
    expect(within(steps).getAllByRole('listitem')).toHaveLength(3);
    expect(
      screen.getByRole('heading', { name: /frequently asked questions/i }),
    ).toBeInTheDocument();
  });
});

describe('SiteFooter', () => {
  it('links to events and about, with no system status', () => {
    render(<SiteFooter />);
    const nav = screen.getByRole('navigation', { name: /footer/i });
    expect(within(nav).getByRole('link', { name: 'Events' })).toHaveAttribute('href', '/events');
    expect(within(nav).getByRole('link', { name: 'About' })).toHaveAttribute('href', '/about');
    expect(within(nav).queryByRole('link', { name: /status/i })).not.toBeInTheDocument();
  });
});

describe('pages', () => {
  it('home no longer embeds the status card', () => {
    seedSession(null);
    renderApp(<HomePage />);
    expect(screen.queryByText(/backend connectivity/i)).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument();
  });

  it('the status page hosts the connectivity card', () => {
    renderApp(<StatusPage />);
    expect(screen.getByRole('heading', { level: 1, name: /system status/i })).toBeInTheDocument();
    expect(screen.getByText(/checking backend connectivity/i)).toBeInTheDocument();
  });
});
