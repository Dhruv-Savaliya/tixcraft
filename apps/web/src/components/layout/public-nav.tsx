'use client';

import { Menu, X } from 'lucide-react';
import { useState } from 'react';
import { MainNav } from './main-nav';
import { BrandLogo } from './brand-logo';
import { ThemeSelector } from './theme-selector';

/**
 * Floating bar: sticky inside the page flow (it takes its own space, so it never covers content
 * or shifts it). On phones the links collapse into a disclosure panel.
 */
export function PublicNav() {
  const [open, setOpen] = useState(false);
  return (
    <header className="sticky top-3 z-30 px-3 pt-3 sm:px-6">
      <div className="mx-auto max-w-7xl rounded-2xl border border-[var(--tix-border)] bg-[var(--tix-surface)]/80 px-3 py-2 shadow-lg backdrop-blur-md sm:px-4">
        <div className="flex items-center gap-3">
          <BrandLogo />
          <div className="ml-auto hidden items-center gap-3 md:flex">
            <MainNav />
            <ThemeSelector />
          </div>
          <button
            type="button"
            className="ml-auto inline-flex size-11 items-center justify-center rounded-lg hover:bg-[var(--tix-tint)] md:hidden"
            aria-expanded={open}
            aria-controls="mobile-nav"
            aria-label={open ? 'Close menu' : 'Open menu'}
            onClick={() => setOpen((v) => !v)}
          >
            {open ? (
              <X className="size-5" aria-hidden="true" />
            ) : (
              <Menu className="size-5" aria-hidden="true" />
            )}
          </button>
        </div>
        {open && (
          <div
            id="mobile-nav"
            className="mt-2 space-y-3 border-t border-[var(--tix-border)] pt-3 md:hidden"
          >
            <MainNav />
            <ThemeSelector />
          </div>
        )}
      </div>
    </header>
  );
}
