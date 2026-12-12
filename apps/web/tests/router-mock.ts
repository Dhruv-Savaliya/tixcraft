import { vi } from 'vitest';

export const push = vi.fn();

/** Controls what usePathname() returns in a test. */
export const pathname = vi.fn(() => '/');
