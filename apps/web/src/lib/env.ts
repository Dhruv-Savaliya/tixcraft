import { z } from 'zod';

const DEFAULT_API_URL = 'http://localhost:4000/api';

const publicEnvSchema = z.object({
  NEXT_PUBLIC_API_URL: z
    .string()
    .trim()
    .optional()
    .transform((value) => (value && value.length > 0 ? value : DEFAULT_API_URL))
    .refine(
      (value) => value.startsWith('http://') || value.startsWith('https://'),
      'NEXT_PUBLIC_API_URL must start with http:// or https://',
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
