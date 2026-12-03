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
  SUPABASE_URL: z.string().url().optional().or(z.literal('')),
  SUPABASE_ANON_KEY: z.string().optional(),
  CLIENT_URL: z
    .string()
    .default('http://localhost:5173')
    .refine((val) => val.split(',').every((u) => z.string().url().safeParse(u.trim()).success), 'CLIENT_URL must be one or more valid URLs'),
  // File storage: Cloudinary (private assets) when deployed, local disk for tests/offline dev.
  STORAGE_DRIVER: z.enum(['cloudinary', 'local']).default('local'),
  STORAGE_DIR: z.string().default(path.join(backendRoot, 'storage')),
  CLOUDINARY_CLOUD_NAME: z.string().optional(),
  CLOUDINARY_API_KEY: z.string().optional(),
  CLOUDINARY_API_SECRET: z.string().optional(),
  // Every file lives under this folder, so one Cloudinary account can host several apps.
  CLOUDINARY_FOLDER: z.string().regex(/^[a-z0-9_-]+$/i, 'letters, digits, - and _ only').default('pressworks'),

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

const { CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET } = parsed.data;
if (parsed.data.STORAGE_DRIVER === 'cloudinary' && !(CLOUDINARY_CLOUD_NAME && CLOUDINARY_API_KEY && CLOUDINARY_API_SECRET)) {
  console.error('STORAGE_DRIVER=cloudinary requires CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET (or set STORAGE_DRIVER=local)');
  process.exit(1);
}
if (parsed.data.NODE_ENV === 'production' && parsed.data.STORAGE_DRIVER === 'local') {
  console.warn('Warning: STORAGE_DRIVER=local in production - files are lost whenever the server restarts. Use cloudinary.');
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
