import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach, vi } from 'vitest';

afterEach(() => {
  cleanup();
});

vi.mock('next/navigation', async () => {
  const { push, pathname } = await import('./router-mock');
  return { useRouter: () => ({ push, replace: push }), usePathname: () => pathname() };
});
