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
 *   cloudinary  Cloudinary private (authenticated) assets. The API holds the
 *               secret and streams files to authorised users itself, so nothing
 *               is ever publicly reachable and every download passes our access checks.
 *   local       A folder on disk, for the test suite and offline development.
 *
 * Keys are POSIX-style paths such as `orders/PW-000001/PW-000001_race-numbers_2026-12-02_Output/…pdf`.
 */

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

/* ---------------- Cloudinary ---------------- */

/**
 * Every file is a private `raw` asset with `type: authenticated`:
 *  - raw keeps the bytes exactly as written (print PDFs and PNGs are never re-encoded);
 *  - authenticated assets have no public URL. The API downloads them through a
 *    short-lived signed URL and streams them to the user after its own access checks.
 * Keys map 1:1 to public IDs under CLOUDINARY_FOLDER, e.g. `pressworks/orders/PW-000001/…pdf`.
 */
function cloudinaryDriver() {
  const ASSET = { resource_type: 'raw', type: 'authenticated' };
  const SIGNED_URL_TTL_S = 300;
  let sdkPromise;
  const sdk = () => {
    sdkPromise ??= import('cloudinary').then(({ v2 }) => {
      v2.config({ cloud_name: env.CLOUDINARY_CLOUD_NAME, api_key: env.CLOUDINARY_API_KEY, api_secret: env.CLOUDINARY_API_SECRET, secure: true });
      return v2;
    });
    return sdkPromise;
  };
  const publicId = (key) => `${env.CLOUDINARY_FOLDER}/${assertKey(key)}`;
  const isNotFound = (error) => error?.http_code === 404 || error?.error?.http_code === 404;
  const fail = (action, key, error) => {
    logger.error(`Cloudinary ${action} failed for ${key}`, error?.error?.message ?? error?.message ?? error);
    return new Error(`Storage ${action} failed`);
  };

  /** Deletes everything under a public-ID prefix (the Admin API removes up to 1000 per call). */
  async function deletePrefix(prefix) {
    const cloudinary = await sdk();
    for (;;) {
      const result = await cloudinary.api.delete_resources_by_prefix(prefix, ASSET);
      if (!result.partial) break;
    }
  }

  async function download(key) {
    const cloudinary = await sdk();
    const url = cloudinary.utils.private_download_url(publicId(key), '', {
      ...ASSET,
      expires_at: Math.floor(Date.now() / 1000) + SIGNED_URL_TTL_S,
    });
    const res = await fetch(url);
    if (res.status === 404) throw ApiError.notFound('File not found');
    if (!res.ok) throw fail('download', key, `HTTP ${res.status}`);
    return res;
  }

  const driver = {
    async put(key, data) {
      const cloudinary = await sdk();
      const options = { ...ASSET, public_id: publicId(key), overwrite: true, invalidate: true, use_filename: false, unique_filename: false };
      await new Promise((resolve, reject) => {
        cloudinary.uploader
          .upload_stream(options, (error, result) => (error ? reject(fail('upload', key, error)) : resolve(result)))
          .end(data);
      });
      return key;
    },
    async read(key) {
      return Buffer.from(await (await download(key)).arrayBuffer());
    },
    async stream(key) {
      return Readable.fromWeb((await download(key)).body);
    },
    async size(key) {
      return (await driver.read(key)).length;
    },
    async exists(key) {
      try {
        await (await sdk()).api.resource(publicId(key), ASSET);
        return true;
      } catch (error) {
        if (isNotFound(error)) return false;
        throw fail('lookup', key, error);
      }
    },
    /** Deletes one file, or everything under a folder-like prefix. */
    async remove(prefix) {
      try {
        await (await sdk()).uploader.destroy(publicId(prefix), { ...ASSET, invalidate: true });
        await deletePrefix(`${publicId(prefix)}/`);
      } catch (error) {
        throw fail('remove', prefix, error);
      }
    },
    /** Deletes every file under CLOUDINARY_FOLDER (seed only). */
    async clear() {
      try {
        await deletePrefix(`${env.CLOUDINARY_FOLDER}/`);
      } catch (error) {
        throw fail('clear', env.CLOUDINARY_FOLDER, error);
      }
    },
    /** Fails fast at boot when the credentials are wrong. */
    async verify() {
      try {
        await (await sdk()).api.ping();
      } catch (error) {
        throw new Error(`Cloudinary rejected the credentials: ${error?.error?.message ?? error?.message ?? 'unknown error'}`, { cause: error });
      }
    },
  };
  return driver;
}

export const storage = env.STORAGE_DRIVER === 'cloudinary' ? cloudinaryDriver() : localDriver();
storage.verify ??= async () => {};

/** Pipes a stored file into an HTTP response, ending it cleanly on failure. */
export async function sendFile(res, key) {
  const stream = await storage.stream(key);
  stream.on('error', () => res.destroy()).pipe(res);
}
