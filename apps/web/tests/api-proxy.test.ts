import { describe, expect, it } from 'vitest';
import { apiRewrites } from '@/lib/api-proxy';

describe('apiRewrites', () => {
  it('adds no rewrite when no proxy target is configured (local development)', () => {
    expect(apiRewrites(undefined)).toEqual([]);
    expect(apiRewrites('')).toEqual([]);
    expect(apiRewrites('   ')).toEqual([]);
  });

  it('forwards /api/* to the backend with the same path', () => {
    expect(apiRewrites('https://tixcraft-api.onrender.com')).toEqual([
      { source: '/api/:path*', destination: 'https://tixcraft-api.onrender.com/api/:path*' },
    ]);
  });

  it('trims trailing slashes so paths are not doubled', () => {
    expect(apiRewrites('https://tixcraft-api.onrender.com//')[0]?.destination).toBe(
      'https://tixcraft-api.onrender.com/api/:path*',
    );
  });

  it.each(['ftp://example.com', 'tixcraft-api.onrender.com', '/api', 'javascript:alert(1)'])(
    'refuses %s as a proxy target',
    (bad) => {
      expect(() => apiRewrites(bad)).toThrow(/API_PROXY_TARGET/);
    },
  );
});
