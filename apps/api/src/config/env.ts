import { z } from 'zod';

const optionalPostgresUrl = z
  .string()
  .trim()
  .optional()
  .transform((val) => (val === '' ? undefined : val))
  .refine(
    (val) => val === undefined || val.startsWith('postgresql://') || val.startsWith('postgres://'),
    { message: 'Database URL must start with postgresql:// or postgres://' },
  );

const optionalText = () =>
  z
    .string()
    .trim()
    .optional()
    .transform((val) => (val === '' ? undefined : val));

export const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(4000),
    CORS_ORIGIN: z.string().trim().min(1).default('http://localhost:3000'),
    DATABASE_URL: optionalPostgresUrl,
    DIRECT_URL: optionalPostgresUrl,
    TEST_DATABASE_URL: optionalPostgresUrl,
    DATABASE_SSL_CA_PATH: z
      .string()
      .trim()
      .optional()
      .transform((val) => (val === '' ? undefined : val)),
    JWT_SECRET: z
      .string()
      .optional()
      .transform((val) => (val === '' ? undefined : val)),
    AUTH_RATE_LIMIT: z.coerce.number().int().min(1).default(10),
    JWT_EXPIRES_IN: z.string().trim().min(1).default('15m'),
    // Transactional email over Brevo's REST API (Render Free blocks SMTP). 'none' sends nothing.
    MAIL_PROVIDER: z.enum(['brevo', 'none']).default('none'),
    BREVO_API_KEY: optionalText(),
    MAIL_FROM_NAME: z.string().trim().min(1).default('Tixcraft'),
    MAIL_FROM_EMAIL: z.string().trim().email().default('no-reply@tixcraft.example'),
    // Public web origin used to build links in emails and OAuth redirects.
    APP_URL: z.string().trim().url().default('http://localhost:3000'),
    GOOGLE_CLIENT_ID: optionalText(),
    GOOGLE_CLIENT_SECRET: optionalText(),
    GOOGLE_CALLBACK_URL: optionalText(),
  })
  .superRefine((data, ctx) => {
    if (data.JWT_SECRET !== undefined && data.JWT_SECRET.length < 32) {
      ctx.addIssue({
        code: 'custom',
        path: ['JWT_SECRET'],
        message: 'JWT_SECRET must be at least 32 characters when configured',
      });
    }
    if (data.NODE_ENV === 'production' && !data.DATABASE_URL) {
      ctx.addIssue({
        code: 'custom',
        path: ['DATABASE_URL'],
        message: 'DATABASE_URL is required in production',
      });
    }
  });

export type AppEnv = z.infer<typeof envSchema>;

export function validateEnv(rawEnv: Record<string, unknown>): AppEnv {
  const parsed = envSchema.safeParse(rawEnv);
  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `${issue.path.join('.') || 'env'}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid environment configuration: ${details}`);
  }
  return parsed.data;
}

export function parseCorsOrigins(rawOrigin: string): string[] {
  return rawOrigin
    .split(',')
    .map((origin) => origin.trim())
    .filter((origin) => origin.length > 0);
}
