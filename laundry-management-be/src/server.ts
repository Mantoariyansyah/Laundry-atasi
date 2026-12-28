import 'dotenv/config';
import { buildApp } from './app.js';
import { env } from './config/env.js';
import { disconnectPrisma } from './lib/prisma.js';

async function main(): Promise<void> {
  const app = await buildApp();

  let closing = false;
  const shutdown = async (signal: string): Promise<void> => {
    if (closing) return;
    closing = true;
    app.log.info({ signal }, 'Shutting down Atasi Laundry API');
    try {
      await app.close();
      await disconnectPrisma();
      process.exit(0);
    } catch (error) {
      app.log.error(error, 'Error while shutting down');
      process.exit(1);
    }
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));

  try {
    await app.listen({ host: env.HOST, port: env.PORT });
  } catch (error) {
    app.log.error(error, 'Failed to start the server');
    process.exit(1);
  }
}

void main();
