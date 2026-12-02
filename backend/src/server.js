import { createApp } from './app.js';
import { env } from './config/env.js';
import { connectDatabase, dbKind, disconnectDatabase } from './db/index.js';
import { migrate } from './db/migrate.js';
import { storage } from './services/storageService.js';
import { logger } from './utils/logger.js';

async function start() {
  await connectDatabase();
  // Schema migrations are idempotent and run on every boot, so a fresh Supabase
  // project is ready the first time the API starts.
  await migrate({ log: (m) => logger.info(m) });
  logger.info(`Database connected (${dbKind()})`);
  if (await storage.ensureBucket()) logger.info(`Created storage bucket ${env.SUPABASE_STORAGE_BUCKET}`);
  logger.info(`File storage: ${env.STORAGE_DRIVER}`);

  const server = createApp().listen(env.PORT, () => {
    logger.info(`Pressworks API listening on http://localhost:${env.PORT} (${env.NODE_ENV}, payments: ${env.PAYMENT_PROVIDER})`);
  });

  const shutdown = async (signal) => {
    logger.info(`${signal} received, shutting down`);
    server.close(async () => {
      await disconnectDatabase();
      process.exit(0);
    });
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

process.on('unhandledRejection', (err) => logger.error('Unhandled rejection', err));

start().catch((err) => {
  logger.error('Failed to start server', err);
  process.exit(1);
});
