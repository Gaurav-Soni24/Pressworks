import { randomUUID } from 'node:crypto';
import { parse } from 'csv-parse/sync';
import sharp from 'sharp';
import { env } from '../config/env.js';
import { ARTWORK_MIME_TYPES, ASSET_KINDS, CSV_MIME_TYPES, IMAGE_MIME_TYPES, ROLES } from '../constants/index.js';
import * as assets from '../repositories/assets.js';
import { ApiError } from '../utils/ApiError.js';
import { storage } from './storageService.js';

const ALLOWED_BY_KIND = {
  [ASSET_KINDS.IMAGE]: IMAGE_MIME_TYPES,
  [ASSET_KINDS.GALLERY]: IMAGE_MIME_TYPES,
  [ASSET_KINDS.ARTWORK]: ARTWORK_MIME_TYPES,
  [ASSET_KINDS.PROOF]: ARTWORK_MIME_TYPES,
  [ASSET_KINDS.CSV]: CSV_MIME_TYPES,
};

const EXTENSION_FALLBACK = { '.ai': 'ai', '.csv': 'csv', '.svg': 'svg', '.pdf': 'pdf', '.png': 'png' };

/**
 * Checks the file's actual bytes, not just the browser-supplied MIME type,
 * so a renamed executable can't be stored as "logo.png".
 */
function sniffMatches(buffer, extension) {
  const head = buffer.subarray(0, 16);
  const ascii = buffer.subarray(0, 1024).toString('utf8').trimStart();
  switch (extension) {
    case 'png':
      return head.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47]));
    case 'jpg':
      return head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
    case 'webp':
      return head.subarray(0, 4).toString() === 'RIFF' && head.subarray(8, 12).toString() === 'WEBP';
    case 'pdf':
      return head.subarray(0, 4).toString() === '%PDF';
    case 'ai':
      return head.subarray(0, 4).toString() === '%PDF' || head.subarray(0, 4).toString() === '%!PS';
    case 'svg':
      return /^(<\?xml[^>]*>\s*)?(<!--[\s\S]*?-->\s*)*(<!DOCTYPE[^>]*>\s*)?<svg[\s>]/i.test(ascii);
    case 'csv':
      return !buffer.subarray(0, 512).includes(0); // text, no NUL bytes
    default:
      return false;
  }
}

function resolveExtension(file, allowed) {
  const byMime = allowed[file.mimetype];
  if (byMime) return byMime;
  // Some browsers send application/octet-stream for .ai/.csv — fall back to the extension.
  const ext = file.originalname.toLowerCase().match(/\.[a-z0-9]+$/)?.[0];
  const fallback = ext && EXTENSION_FALLBACK[ext];
  return fallback && Object.values(allowed).includes(fallback) ? fallback : null;
}

function parseCsv(buffer) {
  let records;
  try {
    records = parse(buffer, { columns: true, bom: true, skip_empty_lines: true, trim: true });
  } catch (err) {
    throw ApiError.badRequest(`CSV could not be read: ${err.message}`);
  }
  if (!records.length) throw ApiError.badRequest('The CSV has a header but no data rows');
  if (records.length > env.MAX_CSV_ROWS)
    throw ApiError.badRequest(`The CSV has ${records.length} rows; the maximum per order is ${env.MAX_CSV_ROWS}`);
  const columns = Object.keys(records[0]).filter(Boolean);
  if (!columns.length) throw ApiError.badRequest('The CSV needs a header row naming each column');
  return { records, columns };
}

export async function saveUpload(file, { owner, kind }) {
  if (!file) throw ApiError.badRequest('Choose a file to upload');
  const allowed = ALLOWED_BY_KIND[kind];
  if (!allowed) throw ApiError.badRequest('Unknown upload type');

  const extension = resolveExtension(file, allowed);
  if (!extension) {
    const accepted = [...new Set(Object.values(allowed))].map((e) => e.toUpperCase()).join(', ');
    throw ApiError.badRequest(`Unsupported file type. Accepted: ${accepted}`);
  }
  if (!sniffMatches(file.buffer, extension))
    throw ApiError.badRequest('The file contents do not match its type');

  const asset = {
    owner,
    kind,
    originalName: file.originalname.slice(0, 200),
    mimeType: file.mimetype,
    extension,
    size: file.size,
    key: `uploads/${owner}/${randomUUID()}.${extension}`,
    isPublic: kind === ASSET_KINDS.GALLERY,
  };

  if (['png', 'jpg', 'webp', 'svg'].includes(extension)) {
    try {
      const meta = await sharp(file.buffer).metadata();
      asset.widthPx = meta.width;
      asset.heightPx = meta.height;
    } catch {
      throw ApiError.badRequest('The image appears to be corrupt');
    }
  }

  if (kind === ASSET_KINDS.CSV) {
    const { records, columns } = parseCsv(file.buffer);
    asset.csv = { columns, rowCount: records.length };
  }

  // Bytes first, then the row: a failed upload never leaves a record pointing at nothing.
  await storage.put(asset.key, file.buffer);
  return assets.create(asset);
}

/** Loads an asset the user is allowed to use: their own, a public one, or any for admins. */
export async function getAccessibleAsset(id, user, { kind } = {}) {
  const asset = await assets.findById(id);
  if (!asset) throw ApiError.notFound('File not found');
  const allowed = asset.isPublic || user?.role === ROLES.ADMIN || (user && String(asset.owner) === String(user._id));
  if (!allowed) throw ApiError.notFound('File not found');
  if (kind && ![].concat(kind).includes(asset.kind)) throw ApiError.badRequest(`Expected a ${[].concat(kind).join(' or ')} file`);
  return asset;
}

export async function readCsvRows(asset) {
  const buffer = await storage.read(asset.key);
  return parseCsv(buffer).records;
}
