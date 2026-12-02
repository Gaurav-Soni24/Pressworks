import { env } from '../config/env.js';

/* Thin wrapper so a structured logger (pino, winston) can replace console later in one place. */
const stamp = () => new Date().toISOString();

export const logger = {
  info: (...args) => !env.isTest && console.log(`[${stamp()}] INFO`, ...args),
  warn: (...args) => !env.isTest && console.warn(`[${stamp()}] WARN`, ...args),
  error: (...args) => console.error(`[${stamp()}] ERROR`, ...args),
};
