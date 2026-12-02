# AGENTS.md — guide for AI coding agents

This file is read by AI coding tools (Claude Code, Codex, Cursor, Copilot, …). Claude Code also loads `CLAUDE.md`, which imports this file.

## Project

**Pressworks**: a web-to-print platform built for the *Digital Heroes PRD (Level 2)*. The PRD is the source of truth for scope. Its requirement-by-requirement mapping lives in `notes/01-requirements.md`. The PRD PDF is gitignored.

```
backend/   Express 5 API (Node ≥ 20, ESM) → Supabase Postgres (pg) + Cloudinary (files)   → see backend/CLAUDE.md
frontend/  React 19 + Vite 8 + Tailwind v4 SPA, deployed on Vercel                       → see frontend/CLAUDE.md
shared/    @pressworks/shared: pricing, configuration rules, text fitting, SVG layout (pure JS, used by BOTH apps)
notes/     human documentation (architecture, schema, API, flows, decisions, setup, keys)
```

## Commands

| Where | Command | What |
|---|---|---|
| backend | `npm run dev` | API on :5000 with `--watch` |
| backend | `npm test` | Vitest: unit + API integration on in-memory Postgres (PGlite) + mocked Cloudinary |
| backend | `npm run lint` | ESLint |
| backend | `npm run migrate` | apply `src/db/migrations/*.sql` (also runs on boot) |
| backend | `npm run seed` | **destructive**: wipes the database and every file under `CLOUDINARY_FOLDER`, then reseeds |
| frontend | `npm run dev` | Vite on :5173, proxies `/api` → :5000 |
| frontend | `npm test` / `npm run lint` / `npm run build` | Vitest / oxlint / production build |

Before saying a change is done, run the tests and the linter of every package you touched. Run `npm run build` for frontend changes.

## Non-negotiable rules

1. **Never commit secrets.** `.env` / `.env.*` are gitignored. Only `.env.example` files, with placeholders, are committed. Don't print secret values in logs or chat.
2. **Git:** small, focused commits with conventional messages (`feat(api): …`, `fix(web): …`, `docs: …`). **Never push.** Don't add co-author trailers. Don't rewrite history.
3. **Don't run `npm run seed` against a real database without asking.** It wipes Supabase tables and Cloudinary files.
4. **Business logic shared by browser and server goes in `shared/`.** Pricing, validation, fitting and layout are written once. The server never trusts a client-computed price.
5. **Money is integer pence; sizes are millimetres.** Format only in the UI.
6. **Role separation (PRD §10):** customers never see production files or other customers' data. Enforce it on the server (SQL scoping + `requireRole`); frontend guards are UX only.
7. **Schema changes = a new migration file** (`backend/src/db/migrations/00N_*.sql`). Never edit an applied migration. Document the change in `notes/04-data-model.md`.
8. **API response shape is stable:** `{ success, message, data, meta? }`, with ids as `_id`. The frontend depends on it.
9. Keep docs in step: when behaviour, env vars or endpoints change, update the matching file in `notes/` (and `.env.example`).

## Where things are

| Need | Look at |
|---|---|
| Endpoints | `backend/src/routes/index.js`, `notes/05-api-reference.md` |
| Database schema | `backend/src/db/migrations/001_initial_schema.sql`, `notes/04-data-model.md` |
| Order pipeline / proofs / payments | `backend/src/services/{pipeline,proof,payment,order}Service.js`, `notes/06-key-flows.md` |
| Print-file engine | `backend/src/render/`, `backend/src/services/printFileService.js` |
| External services & env vars | `notes/10-services-and-keys.md`, `backend/src/config/env.js` |
| Why something is the way it is | `notes/07-decisions-and-tradeoffs.md` |
