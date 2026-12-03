import { createApp } from '../src/app.js';
import { env } from '../src/config/env.js';
import { connectDatabase, dbKind } from '../src/db/index.js';
import { migrate } from '../src/db/migrate.js';
import { storage } from '../src/services/storageService.js';
import { logger } from '../src/utils/logger.js';

const app = createApp();
let readyPromise = null;

async function ensureReady() {
  if (!readyPromise) {
    readyPromise = (async () => {
      await connectDatabase();
      await migrate({ log: (m) => logger.info(m) });
      logger.info(`Database connected (${dbKind()})`);
      await storage.verify();
      logger.info(`File storage: ${env.STORAGE_DRIVER}`);
    })().catch((err) => {
      readyPromise = null;
      throw err;
    });
  }
  return readyPromise;
}

export default async function handler(req, res) {
  await ensureReady();
  return app(req, res);
}

