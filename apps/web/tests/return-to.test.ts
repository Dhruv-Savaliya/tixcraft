import { describe, expect, it } from 'vitest';
import { loginUrlFor, safeReturnTo } from '@/lib/return-to';

describe('safeReturnTo', () => {
  it('accepts internal paths with a query', () => {
    expect(safeReturnTo('/events?book=abc')).toBe('/events?book=abc');
    expect(safeReturnTo('/bookings')).toBe('/bookings');
  });
  it.each([
    'https://evil.com',
    '//evil.com',
    '/\\evil.com',
    'javascript:alert(1)',
    'events',
    '',
    null,
    undefined,
  ])('rejects %s', (value) => {
    expect(safeReturnTo(value)).toBeNull();
  });
  it('rejects control characters', () => {
    expect(safeReturnTo('/events\n//evil.com')).toBeNull();
  });
});

describe('loginUrlFor', () => {
  it('encodes the event id as booking intent and nothing else', () => {
    expect(loginUrlFor('/login', 'e1')).toBe('/login?returnTo=%2Fevents%3Fbook%3De1');
  });
});
