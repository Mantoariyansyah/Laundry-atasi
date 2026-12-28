import 'dotenv/config';
import { defineConfig, env } from 'prisma/config';

/**
 * Prisma 7 configuration.
 * - Schema lives in `prisma/schema.prisma`.
 * - The generated client is written to `src/generated/prisma` (git-ignored, regenerate with `npm run prisma:generate`).
 * - `DATABASE_URL` is read from `.env`; copy `.env.example` to `.env` first.
 */
export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'tsx prisma/seed.ts',
  },
  datasource: {
    url: env('DATABASE_URL'),
  },
});
