import { z } from 'zod';

const DEFAULT_API_URL = 'http://localhost:4000/api';

const publicEnvSchema = z.object({
  NEXT_PUBLIC_API_URL: z
    .string()
    .trim()
    .optional()
    .transform((value) => (value && value.length > 0 ? value : DEFAULT_API_URL))
    .refine(
      // An absolute http(s) URL, or a same-origin path such as /api (served by the proxy).
      // Protocol-relative values (//host, /\\host) are refused: they would leave the site.
      (value) =>
        value.startsWith('http://') ||
        value.startsWith('https://') ||
        (value.startsWith('/') && !value.startsWith('//') && !value.startsWith('/\\')),
      'NEXT_PUBLIC_API_URL must start with http://, https:// or a single / (for example /api)',
    )
    .transform((value) => value.replace(/\/+$/, '')),
});

export function getApiBaseUrl(): string {
  const parsed = publicEnvSchema.safeParse({
    NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL,
  });

  if (!parsed.success) {
    const reason = parsed.error.issues.map((issue) => issue.message).join('; ');
    throw new Error(`Invalid frontend environment configuration: ${reason}`);
  }

  return parsed.data.NEXT_PUBLIC_API_URL;
}
