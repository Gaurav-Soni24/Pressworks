# backend/CLAUDE.md — Express API

Node ≥ 20, ESM, Express 5. Database: **Supabase Postgres** through `pg` (PGlite in tests). Files: **Cloudinary** (local disk in tests). Read the root `AGENTS.md` first.

## Layering (one direction only)

```
routes/index.js → middlewares → controllers → services → repositories → db/
                                              ↘ render/ · integrations/ · storageService · emailService · @pressworks/shared
```

| Layer | Rule |
|---|---|
| `routes/` | URL → middleware chain → controller. No logic. |
| `middlewares/` | `authenticate` / `optionalAuth` / `requireRole('admin')`, `validate({ body, params, query })` (Zod; validated query lands on `req.validatedQuery` because Express 5 `req.query` is read-only), `sanitize`, rate limits, `upload` (multer, memory). |
| `controllers/` | Read `req`, call a service or repository, respond with `ok(res, data, msg, meta)` / `created(...)` from `utils/respond.js`. No business rules, no SQL. |
| `services/` | All business rules. Throw `ApiError.notFound()/conflict()/unprocessable()/…` (`utils/ApiError.js`). Never touch `req`/`res`. Own the transaction boundaries. |
| `repositories/` | The only place with SQL. Parameterised queries only. Return API-shaped objects via `db/mappers.js` (`_id`, nested camelCase). |
| `db/` | `query`, `one`, `many`, `tx`, `afterCommit`, `connectDatabase`; `migrate.js`; `migrations/*.sql`; `sql.js` (`insertParts`/`setParts` with column whitelists, `likePattern`). |

## Database rules

- **SQL only in `repositories/`.** Use `$1, $2…` placeholders, never string-concatenate values. Dynamic column lists must come from a whitelist object (see `PRODUCT_COLUMNS`, `PATCHABLE` in `repositories/orders.js`).
- **Transactions:** wrap multi-row changes in `tx(async () => { … })`. Nested `tx` joins the outer one. Anything with side effects (emails, `queuePrintFiles`) goes in `afterCommit(() => …)`.
- **Races:** prefer conditional updates with a guard (`orders.update(id, patch, { paymentStatus: 'unpaid' })` returns `null` if the guard fails) over read-then-write.
- **Schema changes:** add `src/db/migrations/00N_description.sql`. Never edit an applied migration. Keep RLS enabled on new tables (`alter table x enable row level security;`) and add an `updated_at` trigger. Update `notes/04-data-model.md`.
- Money = integer pence. Sums in SQL need `::int` (Postgres returns bigint/numeric as strings). Dates come back as JS `Date`.
- Error mapping (`middlewares/errorHandler.js`): `23505` → 409, `23503` → 409, `23514`/`23502` → 422, `22P02` → 400.

## Storage rules

- Use `storage` / `sendFile` from `services/storageService.js`. Never call the Cloudinary SDK elsewhere.
- Keys are POSIX paths (`orders/PW-000001/…`). `assertKey` rejects `..`, absolute paths and backslashes.
- Cloudinary assets are private (`raw`, `authenticated`). Serve files **through the API** after an access check; never hand out Cloudinary URLs.

## Security checklist for any new endpoint

1. A Zod schema in `validators/index.js` for body, params and query (ids are `objectId` = `z.uuid()`).
2. `authenticate` + `requireRole('admin')` where needed. Customer data is always scoped by `customer_id`/`owner_id` in the SQL, and returns 404 (not 403) for others' records.
3. Never return `password_hash`, production file keys (to customers) or `approvedFromIp` (to customers).

## Testing

- `npm test` runs Vitest with `DATABASE_URL=pglite://memory` and `STORAGE_DRIVER=local` (`vitest.config.js`). No network.
- API tests: `tests/api.test.js` (supertest agents per role). Storage driver: `tests/cloudinaryStorage.test.js` (mocked SDK).
- Add a test for every new rule, especially permission boundaries and price/order logic.
- `npm run lint` must be clean (ESLint flat config; unused vars must start with `_`).

## Env

All variables are validated in `src/config/env.js`. Adding one means updating `env.js` + `.env.example` + `notes/10-services-and-keys.md`. The real `.env` is never committed or printed.
