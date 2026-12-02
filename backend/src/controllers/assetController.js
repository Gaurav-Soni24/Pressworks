import { ASSET_KINDS, ROLES } from '../constants/index.js';
import { getAccessibleAsset, saveUpload } from '../services/assetService.js';
import { storage } from '../services/storageService.js';
import { ApiError } from '../utils/ApiError.js';
import { created } from '../utils/respond.js';

const ADMIN_ONLY_KINDS = [ASSET_KINDS.GALLERY, ASSET_KINDS.PROOF];

export async function upload(req, res) {
  const { kind } = req.validatedQuery;
  if (ADMIN_ONLY_KINDS.includes(kind) && req.user.role !== ROLES.ADMIN) throw ApiError.forbidden();
  const asset = await saveUpload(req.file, { owner: req.user._id, kind });
  created(res, asset, 'File uploaded');
}

const CONTENT_TYPES = { png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp', svg: 'image/svg+xml', pdf: 'application/pdf', ai: 'application/postscript', csv: 'text/csv' };

/**
 * Streams an asset to its owner (or anyone, for public gallery images).
 * The sandbox CSP stops an uploaded SVG from ever running script.
 */
export async function file(req, res) {
  const asset = await getAccessibleAsset(req.params.id, req.user);
  res.setHeader('Content-Type', CONTENT_TYPES[asset.extension] ?? 'application/octet-stream');
  res.setHeader('Content-Security-Policy', "default-src 'none'; img-src data:; style-src 'unsafe-inline'; sandbox");
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', asset.isPublic ? 'public, max-age=86400' : 'private, max-age=3600');
  if (req.query.download === '1') res.attachment(asset.originalName);
  storage.stream(asset.key).on('error', () => res.destroy()).pipe(res);
}
