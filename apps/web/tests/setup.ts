import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach, vi } from 'vitest';

afterEach(() => {
  cleanup();
  // Personalisation lives in localStorage; never let one test's choices leak into the next.
  window.localStorage.clear();
});

vi.mock('next/navigation', async () => {
  const { push, pathname, search } = await import('./router-mock');
  return {
    useRouter: () => ({ push, replace: push }),
    usePathname: () => pathname(),
    useSearchParams: () => new URLSearchParams(search.current),
  };
});
