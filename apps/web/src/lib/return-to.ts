/** Only same-site relative paths may be used as a post-login destination (no open redirect). */
export function safeReturnTo(value: string | null | undefined): string | null {
  if (!value || !value.startsWith('/')) return null;
  if (value.startsWith('//') || value.startsWith('/\\')) return null;
  if (/[\u0000-\u001f\u007f]/.test(value)) return null;
  return value;
}

/** Login/register URL that brings the guest back to the event they wanted to book. */
export function loginUrlFor(page: '/login' | '/register', eventId: string): string {
  const returnTo = `/events?book=${encodeURIComponent(eventId)}`;
  return `${page}?returnTo=${encodeURIComponent(returnTo)}`;
}
