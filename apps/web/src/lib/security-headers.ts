export interface HeaderRule {
  source: string;
  headers: { key: string; value: string }[];
}

/**
 * Response headers for every page. A script-src CSP is not set: Next.js and the theme script use
 * inline scripts, so it would need 'unsafe-inline' (no real protection) or per-request nonces.
 * The directives below are the ones that are safe without that.
 */
export const securityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
  {
    key: 'Content-Security-Policy',
    value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'; form-action 'self'",
  },
];

export const securityHeaderRules = (): HeaderRule[] => [
  { source: '/:path*', headers: securityHeaders },
];
