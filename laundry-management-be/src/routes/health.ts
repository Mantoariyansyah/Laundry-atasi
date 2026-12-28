import type { FastifyInstance } from 'fastify';
import { env } from '../config/env.js';

/** Liveness probe used by developers, the frontend integration check and deployments. */
export async function healthRoutes(app: FastifyInstance): Promise<void> {
  app.get('/health', async () => ({
    status: 'ok',
    service: 'atasi-laundry-be',
    timezone: env.APP_TIMEZONE,
    time: new Date().toISOString(),
  }));
}
