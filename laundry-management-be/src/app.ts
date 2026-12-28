import cors from '@fastify/cors';
import Fastify, { type FastifyError, type FastifyInstance, type FastifyServerOptions } from 'fastify';
import { ZodError } from 'zod';
import { env } from './config/env.js';
import { ApiError } from './lib/api-error.js';
import { authRoutes } from './modules/auth/routes.js';
import { catalogRoutes } from './modules/catalog/routes.js';
import { inventoryRoutes } from './modules/inventory/routes.js';
import { ownerRoutes } from './modules/owner/routes.js';
import { posRoutes } from './modules/pos/routes.js';
import { healthRoutes } from './routes/health.js';

/** API prefix shared by every route; matches VITE_API_BASE_URL=/api in the frontend. */
export const API_PREFIX = '/api';

/**
 * Builds the Fastify app without listening, so tests can use `app.inject()`.
 * Error responses always follow `{ code, message, details? }`, the shape `src/services/http.ts` understands.
 */
export async function buildApp(options: FastifyServerOptions = {}): Promise<FastifyInstance> {
  const app = Fastify({
    logger: options.logger ?? env.NODE_ENV !== 'test',
    ...options,
  });

  await app.register(cors, {
    origin: env.corsOrigins.includes('*') ? true : env.corsOrigins,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  });

  app.setErrorHandler((error: FastifyError | ApiError | ZodError, request, reply) => {
    if (error instanceof ApiError) {
      return reply.status(error.status).send({
        code: error.code,
        message: error.message,
        ...(error.details !== undefined ? { details: error.details } : {}),
      });
    }
    if (error instanceof ZodError) {
      return reply.status(422).send({
        code: 'VALIDATION',
        message: error.issues[0]?.message ?? 'Invalid request.',
        details: error.issues,
      });
    }
    const fastifyError = error as FastifyError & { code?: string; meta?: { target?: unknown } };
    const prismaCode = fastifyError.code;
    if (prismaCode === 'P2002') {
      return reply.status(409).send({ code: 'CONFLICT', message: 'Data dengan nilai yang sama sudah ada.' });
    }
    if (prismaCode === 'P2025') {
      return reply.status(404).send({ code: 'NOT_FOUND', message: 'Data tidak ditemukan.' });
    }
    if (prismaCode === 'P2003') {
      return reply.status(422).send({ code: 'VALIDATION', message: 'Referensi data tidak valid.' });
    }
    if (prismaCode === 'P2034') {
      return reply.status(409).send({ code: 'CONFLICT', message: 'Terjadi konflik transaksi. Silakan coba lagi.' });
    }
    if (fastifyError.validation) {
      return reply.status(422).send({ code: 'VALIDATION', message: fastifyError.message });
    }
    const statusCode = typeof fastifyError.statusCode === 'number' ? fastifyError.statusCode : 500;
    if (statusCode >= 400 && statusCode < 500) {
      return reply.status(statusCode).send({
        code: typeof fastifyError.code === 'string' ? fastifyError.code : `HTTP_${statusCode}`,
        message: fastifyError.message,
      });
    }
    request.log.error({ err: error }, 'Unhandled error');
    return reply.status(500).send({ code: 'INTERNAL_ERROR', message: 'Something went wrong. Please try again.' });
  });

  app.setNotFoundHandler((request, reply) =>
    reply.status(404).send({
      code: 'NOT_FOUND',
      message: `Route ${request.method} ${request.url} was not found.`,
    }),
  );

  await app.register(healthRoutes, { prefix: API_PREFIX });
  await app.register(authRoutes, { prefix: API_PREFIX });
  await app.register(catalogRoutes, { prefix: API_PREFIX });
  await app.register(ownerRoutes, { prefix: API_PREFIX });
  await app.register(posRoutes, { prefix: API_PREFIX });
  await app.register(inventoryRoutes, { prefix: API_PREFIX });

  return app;
}
