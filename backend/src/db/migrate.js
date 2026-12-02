import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { connectDatabase, disconnectDatabase, exec, many, query, tx } from './index.js';

const MIGRATIONS_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), 'migrations');

/**
 * Applies every migrations/NNN_*.sql file not yet recorded in schema_migrations,
 * in order, each inside its own transaction. Safe to run on every deploy.
 */
export async function migrate({ log = console.log } = {}) {
  await query(`create table if not exists schema_migrations (
    name text primary key,
    applied_at timestamptz not null default now()
  )`);
  await query('alter table schema_migrations enable row level security');
  const applied = new Set((await many('select name from schema_migrations')).map((r) => r.name));
  const files = (await fs.readdir(MIGRATIONS_DIR)).filter((f) => f.endsWith('.sql')).sort();
  for (const file of files) {
    if (applied.has(file)) continue;
    const sql = await fs.readFile(path.join(MIGRATIONS_DIR, file), 'utf8');
    await tx(async () => {
      await exec(sql);
      await query('insert into schema_migrations (name) values ($1)', [file]);
    });
    log(`  applied ${file}`);
  }
}

/**
 * Drops every object this app owns (tables, sequence, trigger function) —
 * used by the seed and the test suite only. It deliberately does not drop the
 * `public` schema itself, so Supabase's role grants on it stay intact.
 */
export async function resetSchema() {
  await exec(`
    drop table if exists gallery_items, proofs, order_files, order_stage_history, orders, designs,
      assets, templates, products, divisions, users, schema_migrations cascade;
    drop sequence if exists order_number_seq;
    drop function if exists set_updated_at() cascade;
  `);
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  await connectDatabase();
  console.log('Running migrations…');
  await migrate();
  console.log('Database is up to date.');
  await disconnectDatabase();
}
