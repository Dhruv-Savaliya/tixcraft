export interface Rewrite {
  source: string;
  destination: string;
}

/**
 * Same-origin API proxy. When API_PROXY_TARGET is set (production on Vercel), the browser calls
 * `/api/...` on the site's own domain and Next forwards it to the backend. Cookies then stay
 * first-party, so the SameSite=Lax refresh cookie works across the Vercel and Render domains.
 * Without a target (local development) no rewrite is added and the SPA calls the API directly.
 */
export function apiRewrites(target: string | undefined): Rewrite[] {
  const trimmed = target?.trim();
  if (!trimmed) return [];
  if (!/^https?:\/\/[^/\s]+/i.test(trimmed)) {
    throw new Error('API_PROXY_TARGET must start with http:// or https:// and include a host');
  }
  const base = trimmed.replace(/\/+$/, '');
  return [{ source: '/api/:path*', destination: `${base}/api/:path*` }];
}
