export const ROLES = Object.freeze({ CUSTOMER: 'customer', ADMIN: 'admin' });

export const AUTH_COOKIE = 'pw_token';

export const ASSET_KINDS = Object.freeze({
  IMAGE: 'image', // logos and pictures placed in the designer
  ARTWORK: 'artwork', // finished customer artwork (upload path)
  CSV: 'csv', // variable-data sheets
  GALLERY: 'gallery', // public work gallery imagery
  PROOF: 'proof', // admin-issued revised proofs
});

export const ARTWORK_MIME_TYPES = {
  'application/pdf': 'pdf',
  'image/svg+xml': 'svg',
  'application/postscript': 'ai',
  'application/illustrator': 'ai',
  'image/png': 'png',
};

export const IMAGE_MIME_TYPES = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/svg+xml': 'svg',
  'image/webp': 'webp',
};

export const CSV_MIME_TYPES = {
  'text/csv': 'csv',
  'application/vnd.ms-excel': 'csv',
  'text/plain': 'csv',
};

export const PAYMENT_STATUS = Object.freeze({ UNPAID: 'unpaid', PAID: 'paid', REFUNDED: 'refunded' });

export const FILE_STATUS = Object.freeze({
  LOCKED: 'locked', // proof not approved yet — approval gate closed
  GENERATING: 'generating',
  READY: 'ready',
  FAILED: 'failed',
});

/** Fonts the print engine can reproduce identically in browser, PNG and PDF output. */
export const FONT_FAMILIES = ['sans', 'serif', 'mono'];

export const PAGE_SIZE = { DEFAULT: 12, MAX: 100 };
