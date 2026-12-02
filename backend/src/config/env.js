import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config({ quiet: true });

const backendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(5000),
  // Supabase Postgres connection string (Project Settings → Database), or
  // pglite://memory | pglite://./.pglite for an in-process Postgres (tests, offline dev).
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  DATABASE_SSL: z.enum(['require', 'disable']).default('require'),
  DATABASE_POOL_MAX: z.coerce.number().int().positive().default(10),
  JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters'),
  JWT_EXPIRES_IN: z.string().default('7d'),
  CLIENT_URL: z.string().url().default('http://localhost:5173'),
  // File storage: Supabase Storage in deployed environments, local disk for tests/offline dev.
  STORAGE_DRIVER: z.enum(['supabase', 'local']).default('supabase'),
  STORAGE_DIR: z.string().default(path.join(backendRoot, 'storage')),
  SUPABASE_URL: z.string().url().optional(),
  SUPABASE_SERVICE_ROLE_KEY: z.string().optional(),
  SUPABASE_STORAGE_BUCKET: z.string().default('pressworks-files'),

  CURRENCY: z.string().length(3).default('GBP'),
  VAT_RATE: z.coerce.number().min(0).max(1).default(0.2),

  // Payments: "stripe" for real checkout, "demo" for a clearly-labelled test gateway.
  PAYMENT_PROVIDER: z.enum(['stripe', 'demo']).default('demo'),
  STRIPE_SECRET_KEY: z.string().optional(),
  STRIPE_WEBHOOK_SECRET: z.string().optional(),

  // Email: without SMTP settings, messages are logged instead of sent.
  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.coerce.number().optional(),
  SMTP_USER: z.string().optional(),
  SMTP_PASS: z.string().optional(),
  MAIL_FROM: z.string().default('Pressworks <orders@pressworks.local>'),
  ADMIN_NOTIFY_EMAIL: z.string().optional(),

  MAX_UPLOAD_MB: z.coerce.number().positive().default(25),
  MAX_CSV_ROWS: z.coerce.number().int().positive().default(2000),
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  const problems = parsed.error.issues.map((i) => `  - ${i.path.join('.')}: ${i.message}`);
  console.error(`Invalid environment configuration:\n${problems.join('\n')}`);
  process.exit(1);
}

if (parsed.data.STORAGE_DRIVER === 'supabase' && (!parsed.data.SUPABASE_URL || !parsed.data.SUPABASE_SERVICE_ROLE_KEY)) {
  console.error('STORAGE_DRIVER=supabase requires SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (or set STORAGE_DRIVER=local)');
  process.exit(1);
}
if (parsed.data.PAYMENT_PROVIDER === 'stripe' && !parsed.data.STRIPE_SECRET_KEY) {
  console.error('PAYMENT_PROVIDER=stripe requires STRIPE_SECRET_KEY');
  process.exit(1);
}

export const env = Object.freeze({
  ...parsed.data,
  isProduction: parsed.data.NODE_ENV === 'production',
  isTest: parsed.data.NODE_ENV === 'test',
});
