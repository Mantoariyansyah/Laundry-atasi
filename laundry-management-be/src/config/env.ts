import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  HOST: z.string().min(1).default('0.0.0.0'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  DATABASE_URL: z.string().min(1).optional(),
  TEST_DATABASE_URL: z.string().min(1).optional(),
  CORS_ORIGIN: z.string().default('http://localhost:5173'),
  APP_TIMEZONE: z.string().default('Asia/Jakarta'),
  SESSION_TTL_HOURS: z.coerce.number().positive().default(12),
  SEED_OWNER_ID: z.string().default('OWN-001'),
  SEED_OWNER_PIN: z.string().default('1812'),
  SEED_TENANT_SLUG: z.string().default('atasi'),
});

const parsed = envSchema.safeParse(process.env);
if (!parsed.success) {
  console.error('Invalid environment variables:', parsed.error.issues);
  throw new Error('Invalid environment configuration');
}

export const env = {
  ...parsed.data,
  corsOrigins: parsed.data.CORS_ORIGIN.split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
};

/** DATABASE_URL is optional for pure health checks, required as soon as the database is touched. */
export function requireDatabaseUrl(): string {
  if (!env.DATABASE_URL) {
    throw new Error('DATABASE_URL is not set. Copy laundry-management-be/.env.example to .env and fill it in.');
  }
  return env.DATABASE_URL;
}
