import { AsyncLocalStorage } from 'node:async_hooks';
import pg from 'pg';
import { env } from '../config/env.js';
import { logger } from '../utils/logger.js';

/**
 * One tiny data-access surface for the whole API: `query`, `one`, `many`,
 * `tx`. Two drivers sit behind it:
 *
 *   - Supabase Postgres (any `postgres://` URL) through node-postgres, pooled.
 *   - PGlite (`pglite://memory` or `pglite://./folder`): real Postgres compiled to
 *     WebAssembly, in-process — used by the test suite and for offline dev.
 *
 * Transactions are carried by AsyncLocalStorage, so any service function
 * called inside `tx()` automatically runs on the transaction's connection.
 */

// BIGINT (count/sum) and NUMERIC come back as strings by default; every value we
// store fits safely in a JS number (money is integer pence, sizes are mm).
pg.types.setTypeParser(20, (v) => Number(v));
pg.types.setTypeParser(1700, (v) => Number(v));

const txStore = new AsyncLocalStorage();
let driver = null;

async function createPgDriver(url) {
  const local = /@(localhost|127\.0\.0\.1)(:|\/)/.test(url);
  const isServerless = Boolean(process.env.VERCEL);
  const pool = new pg.Pool({
    connectionString: url,
    max: isServerless ? Math.min(env.DATABASE_POOL_MAX, 2) : env.DATABASE_POOL_MAX,
    // Supabase requires TLS; its pooler certificate chain isn't in Node's store.
    ssl: local || env.DATABASE_SSL === 'disable' ? false : { rejectUnauthorized: false },
    idleTimeoutMillis: isServerless ? 5_000 : 30_000,
    allowExitOnIdle: isServerless,
  });
  pool.on('error', (err) => logger.error('Postgres pool error', err));
  return {
    kind: 'postgres',
    query: (text, params) => pool.query(text, params),
    async transaction(fn) {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const result = await fn({ query: (text, params) => client.query(text, params), exec: (sql) => client.query(sql) });
        await client.query('COMMIT');
        return result;
      } catch (err) {
        await client.query('ROLLBACK').catch(() => {});
        throw err;
      } finally {
        client.release();
      }
    },
    exec: (sql) => pool.query(sql),
    close: () => pool.end(),
  };
}

async function createPgliteDriver(url) {
  const { PGlite } = await import('@electric-sql/pglite');
  const location = url.replace(/^pglite:\/\//, '');
  const db = location === 'memory' || location === '' ? await PGlite.create() : await PGlite.create(location);
  const wrap = (result) => ({ rows: result.rows, rowCount: result.affectedRows || result.rows.length });
  return {
    kind: 'pglite',
    query: async (text, params) => wrap(await db.query(text, params)),
    transaction: (fn) =>
      db.transaction((tx) => fn({ query: async (text, params) => wrap(await tx.query(text, params)), exec: (sql) => tx.exec(sql) })),
    exec: (sql) => db.exec(sql),
    close: () => db.close(),
  };
}

export async function connectDatabase(url = env.DATABASE_URL) {
  if (driver) return driver;
  driver = url.startsWith('pglite://') ? await createPgliteDriver(url) : await createPgDriver(url);
  await driver.query('select 1');
  return driver;
}

export async function disconnectDatabase() {
  if (!driver) return;
  const current = driver;
  driver = null;
  await current.close();
}

function active() {
  const tx = txStore.getStore();
  if (tx) return tx;
  if (!driver) throw new Error('Database is not connected — call connectDatabase() first');
  return driver;
}

/** Runs a parameterised statement ($1, $2 …) — values are never interpolated into SQL. */
export const query = (text, params = []) => active().query(text, params);

/** First row or null. */
export const one = async (text, params) => (await query(text, params)).rows[0] ?? null;

/** All rows. */
export const many = async (text, params) => (await query(text, params)).rows;

/** Multi-statement SQL (migrations only). */
export const exec = (sql) => active().exec(sql);

/**
 * Runs `fn` atomically. Nested calls join the outer transaction, so services
 * can compose freely without worrying about who opened it.
 */
export async function tx(fn) {
  if (txStore.getStore()) return fn();
  if (!driver) throw new Error('Database is not connected');
  const after = [];
  const result = await driver.transaction((client) => txStore.run({ ...client, after }, fn));
  // Side effects (background jobs, emails) only once the data is committed,
  // and outside the transaction's async context.
  txStore.exit(() => after.forEach(runDetached));
  return result;
}

/** Runs a post-commit side effect; its failure is logged, never thrown into the request. */
function runDetached(cb) {
  Promise.resolve()
    .then(cb)
    .catch((err) => logger.error('Post-commit task failed', err));
}

/** Defers `cb` until the surrounding transaction commits (runs now if there is none). */
export function afterCommit(cb) {
  const current = txStore.getStore();
  if (current) current.after.push(cb);
  else runDetached(cb);
}

export const dbKind = () => driver?.kind ?? null;
