import compression from 'compression';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import morgan from 'morgan';
import { env } from './config/env.js';
import * as payments from './controllers/paymentController.js';
import { connectDatabase, dbKind } from './db/index.js';
import { migrate } from './db/migrate.js';
import { errorHandler, notFound } from './middlewares/errorHandler.js';
import { apiLimiter } from './middlewares/rateLimit.js';
import { sanitizeRequest } from './middlewares/sanitize.js';
import routes from './routes/index.js';
import { storage } from './services/storageService.js';
import { logger } from './utils/logger.js';

export function createApp() {
  const app = express();

  app.set('trust proxy', 1); // correct client IPs behind Render/Vercel proxies (rate limits, approval logs)
  app.disable('x-powered-by');

  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
  app.use(cors({ origin: env.CLIENT_URL.split(',').map((o) => o.trim().replace(/\/+$/, '')), credentials: true }));
  app.use(compression());
  if (!env.isTest) app.use(morgan(env.isProduction ? 'combined' : 'dev'));

  // Stripe needs the untouched body to verify its signature, so this route is mounted before JSON parsing.
  app.post('/api/payments/stripe/webhook', express.raw({ type: 'application/json' }), payments.stripeWebhook);

  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());
  app.use(sanitizeRequest);
  // API responses are per-user; never let a browser or proxy reuse one.
  app.use('/api', (_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });
  app.get('/', (_req, res) => res.json({ success: true, message: 'Pressworks API', data: { health: '/api/health' } }));
  app.use('/api', apiLimiter, routes);

  app.use(notFound);
  app.use(errorHandler);
  return app;
}

let readyPromise = null;
let cachedApp = null;

/** Serverless entrypoint for Vercel (shared by /api and auto-detected src/app.js). */
export default async function handler(req, res) {
  if (!readyPromise) {
    readyPromise = (async () => {
      await connectDatabase();
      await migrate({ log: (m) => logger.info(m) });
      logger.info(`Database connected (${dbKind()})`);
      await storage.verify();
      logger.info(`File storage: ${env.STORAGE_DRIVER}`);
      cachedApp = createApp();
    })().catch((err) => {
      readyPromise = null;
      cachedApp = null;
      throw err;
    });
  }
  await readyPromise;
  return cachedApp(req, res);
}
