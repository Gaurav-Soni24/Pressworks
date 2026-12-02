import multer from 'multer';
import { env } from '../config/env.js';

/**
 * Files are held in memory just long enough to be type-checked by content
 * (see assetService) before being written to storage.
 */
export const uploadSingle = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: env.MAX_UPLOAD_MB * 1024 * 1024, files: 1 },
}).single('file');
