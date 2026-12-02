import { createReadStream } from 'node:fs';
import fs from 'node:fs/promises';
import path from 'node:path';
import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';

/**
 * Local-disk storage driver. Every caller goes through this interface
 * (put / read / stream / remove / size), so swapping to S3, R2 or Supabase
 * Storage means writing one new driver with the same five methods.
 */
const root = path.resolve(env.STORAGE_DIR);

function resolveKey(key) {
  const full = path.resolve(root, key);
  // Block path traversal: a key can never escape the storage root.
  if (!full.startsWith(root + path.sep)) throw ApiError.badRequest('Invalid storage key');
  return full;
}

export const storage = {
  async put(key, data) {
    const full = resolveKey(key);
    await fs.mkdir(path.dirname(full), { recursive: true });
    await fs.writeFile(full, data);
    return key;
  },
  read(key) {
    return fs.readFile(resolveKey(key));
  },
  stream(key) {
    return createReadStream(resolveKey(key));
  },
  async size(key) {
    return (await fs.stat(resolveKey(key))).size;
  },
  async exists(key) {
    try {
      await fs.access(resolveKey(key));
      return true;
    } catch {
      return false;
    }
  },
  async remove(key) {
    await fs.rm(resolveKey(key), { force: true, recursive: true });
  },
};
