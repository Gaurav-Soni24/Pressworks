import { createReadStream } from 'node:fs';
import fs from 'node:fs/promises';
import path from 'node:path';
import { Readable } from 'node:stream';
import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';
import { logger } from '../utils/logger.js';

/**
 * File storage behind one interface — put / read / stream / size / exists / remove.
 *
 *   supabase  Supabase Storage (private bucket). The API holds the service-role
 *             key and streams files to authorised users itself, so the bucket is
 *             never public and every download goes through our access checks.
 *   local     A folder on disk, for the test suite and offline development.
 *
 * Keys are POSIX-style paths such as `orders/PW-000001/PW-000001_race-numbers_2026-12-02_Output/…pdf`.
 */

const CONTENT_TYPES = {
  png: 'image/png',
  jpg: 'image/jpeg',
  webp: 'image/webp',
  svg: 'image/svg+xml',
  pdf: 'application/pdf',
  ai: 'application/postscript',
  csv: 'text/csv',
  zip: 'application/zip',
};

function assertKey(key) {
  // Block traversal and absolute paths: a key can never escape its root.
  if (!key || key.startsWith('/') || key.split('/').some((part) => part === '..' || part === '') || key.includes('\\')) {
    throw ApiError.badRequest('Invalid storage key');
  }
  return key;
}

/* ---------------- Local disk ---------------- */

function localDriver() {
  const root = path.resolve(env.STORAGE_DIR);
  const resolve = (key) => {
    const full = path.resolve(root, assertKey(key));
    if (!full.startsWith(root + path.sep)) throw ApiError.badRequest('Invalid storage key');
    return full;
  };
  return {
    async put(key, data) {
      const full = resolve(key);
      await fs.mkdir(path.dirname(full), { recursive: true });
      await fs.writeFile(full, data);
      return key;
    },
    read: (key) => fs.readFile(resolve(key)),
    stream: async (key) => createReadStream(resolve(key)),
    size: async (key) => (await fs.stat(resolve(key))).size,
    async exists(key) {
      try {
        await fs.access(resolve(key));
        return true;
      } catch {
        return false;
      }
    },
    remove: (prefix) => fs.rm(resolve(prefix), { force: true, recursive: true }),
    clear: () => fs.rm(root, { force: true, recursive: true }),
  };
}

/* ---------------- Supabase Storage ---------------- */

function supabaseDriver() {
  let clientPromise;
  const client = () => {
    clientPromise ??= import('@supabase/supabase-js').then(({ createClient }) =>
      createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } }),
    );
    return clientPromise;
  };
  const bucket = async () => (await client()).storage.from(env.SUPABASE_STORAGE_BUCKET);
  const fail = (action, key, error) => {
    logger.error(`Supabase Storage ${action} failed for ${key}`, error);
    throw error?.statusCode === '404' || /not.?found/i.test(error?.message ?? '') ? ApiError.notFound('File not found') : new Error(`Storage ${action} failed`);
  };

  /** Every object key under a prefix (Storage lists one folder level at a time). */
  async function listAll(prefix) {
    const files = [];
    const walk = async (dir) => {
      for (let offset = 0; ; offset += 100) {
        const { data, error } = await (await bucket()).list(dir, { limit: 100, offset });
        if (error) fail('list', dir, error);
        for (const entry of data) {
          const full = `${dir}/${entry.name}`;
          // Folders have no id/metadata; files do.
          if (entry.id) files.push(full);
          else await walk(full);
        }
        if (data.length < 100) break;
      }
    };
    await walk(prefix);
    return files;
  }

  const driver = {
    async put(key, data) {
      const ext = key.split('.').pop()?.toLowerCase();
      const { error } = await (await bucket()).upload(assertKey(key), data, {
        upsert: true,
        contentType: CONTENT_TYPES[ext] ?? 'application/octet-stream',
      });
      if (error) fail('upload', key, error);
      return key;
    },
    async read(key) {
      const { data, error } = await (await bucket()).download(assertKey(key));
      if (error) fail('download', key, error);
      return Buffer.from(await data.arrayBuffer());
    },
    async stream(key) {
      return Readable.from(await driver.read(key));
    },
    async size(key) {
      return (await driver.read(key)).length;
    },
    async exists(key) {
      const { data, error } = await (await bucket()).exists(assertKey(key));
      return !error && Boolean(data);
    },
    async remove(prefix) {
      assertKey(prefix);
      const keys = (await driver.exists(prefix)) ? [prefix] : await listAll(prefix);
      for (let i = 0; i < keys.length; i += 100) {
        const { error } = await (await bucket()).remove(keys.slice(i, i + 100));
        if (error) fail('remove', prefix, error);
      }
    },
    /** Empties the bucket — seed only. */
    async clear() {
      const { data, error } = await (await bucket()).list('', { limit: 1000 });
      if (error) fail('list', '/', error);
      for (const entry of data) await driver.remove(entry.name);
    },
    /** Creates the private bucket if it doesn't exist yet. */
    async ensureBucket() {
      const supabase = await client();
      const { data } = await supabase.storage.getBucket(env.SUPABASE_STORAGE_BUCKET);
      if (data) return false;
      const { error } = await supabase.storage.createBucket(env.SUPABASE_STORAGE_BUCKET, {
        public: false,
        fileSizeLimit: `${Math.max(env.MAX_UPLOAD_MB, 50)}MB`,
      });
      if (error && !/already exists/i.test(error.message)) throw error;
      return true;
    },
  };
  return driver;
}

export const storage = env.STORAGE_DRIVER === 'supabase' ? supabaseDriver() : localDriver();
storage.ensureBucket ??= async () => false;

/** Pipes a stored file into an HTTP response, ending it cleanly on failure. */
export async function sendFile(res, key) {
  const stream = await storage.stream(key);
  stream.on('error', () => res.destroy()).pipe(res);
}
