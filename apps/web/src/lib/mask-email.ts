/** "dhruv@example.com" -> "d••••@example.com". Anything that is not an email gives a neutral phrase. */
export function maskEmail(email: string): string {
  const at = email.lastIndexOf('@');
  if (at < 1 || at === email.length - 1) return 'your email';
  const local = email.slice(0, at);
  return `${local[0]}${'•'.repeat(Math.min(local.length - 1, 6) || 1)}${email.slice(at)}`;
}
