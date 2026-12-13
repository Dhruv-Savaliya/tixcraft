import Link from 'next/link';

const LINKS = [
  { href: '/events', label: 'Events' },
  { href: '/login', label: 'Log in' },
  { href: '/register', label: 'Create account' },
  { href: '/about', label: 'About' },
];

export function SiteFooter() {
  return (
    <footer className="border-t border-[var(--tix-border)]">
      <div className="mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-10 text-sm text-[var(--tix-muted)] sm:px-8">
        <p>Tixcraft. Engineered for experiences.</p>
        <nav aria-label="Footer">
          <ul className="flex flex-wrap gap-x-5 gap-y-2">
            {LINKS.map(({ href, label }) => (
              <li key={href}>
                <Link href={href} className="rounded hover:text-[var(--tix-text)]">
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </footer>
  );
}
