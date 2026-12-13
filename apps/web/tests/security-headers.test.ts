import { describe, expect, it } from 'vitest';
import { securityHeaders, securityHeaderRules } from '@/lib/security-headers';

const value = (key: string) => securityHeaders.find((h) => h.key === key)?.value;

describe('security headers for the web app', () => {
  it('stops MIME sniffing, framing and referrer leakage', () => {
    expect(value('X-Content-Type-Options')).toBe('nosniff');
    expect(value('X-Frame-Options')).toBe('DENY');
    expect(value('Referrer-Policy')).toBe('strict-origin-when-cross-origin');
  });

  it('turns off powerful browser features the app never uses', () => {
    const policy = value('Permissions-Policy') ?? '';
    for (const feature of ['camera', 'microphone', 'geolocation']) {
      expect(policy).toContain(`${feature}=()`);
    }
  });

  it('restricts framing, base URI, plugins and form targets in the CSP', () => {
    const csp = value('Content-Security-Policy') ?? '';
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("base-uri 'self'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("form-action 'self'");
  });

  it('applies to every route', () => {
    expect(securityHeaderRules()).toEqual([{ source: '/:path*', headers: securityHeaders }]);
  });
});
