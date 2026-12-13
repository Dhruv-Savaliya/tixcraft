import { afterEach, describe, expect, it } from 'vitest';
import { getApiBaseUrl } from '@/lib/env';

const original = process.env.NEXT_PUBLIC_API_URL;
afterEach(() => {
  if (original === undefined) delete process.env.NEXT_PUBLIC_API_URL;
  else process.env.NEXT_PUBLIC_API_URL = original;
});

const withUrl = (value: string | undefined) => {
  if (value === undefined) delete process.env.NEXT_PUBLIC_API_URL;
  else process.env.NEXT_PUBLIC_API_URL = value;
  return getApiBaseUrl();
};

describe('getApiBaseUrl', () => {
  it('defaults to the local API for development', () => {
    expect(withUrl(undefined)).toBe('http://localhost:4000/api');
    expect(withUrl('  ')).toBe('http://localhost:4000/api');
  });

  it('accepts an absolute http(s) URL and trims trailing slashes', () => {
    expect(withUrl('https://api.example.com/api/')).toBe('https://api.example.com/api');
  });

  it('accepts a same-origin path so the browser talks to the proxy', () => {
    expect(withUrl('/api')).toBe('/api');
    expect(withUrl('/api/')).toBe('/api');
  });

  it.each(['api', 'ftp://example.com/api', '//evil.example.com/api', '/\\evil.example.com'])(
    'rejects %s',
    (bad) => {
      expect(() => withUrl(bad)).toThrow(/NEXT_PUBLIC_API_URL/);
    },
  );
});
