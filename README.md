# Pressworks — web-to-print platform (Digital Heroes PRD, Level 2)

A full-stack web-to-print platform for a print & engraving business with six divisions: labels & stickers, race & event numbers, MTB boards, stamps, trophies and laser-cut work.

**Customers can:**
- configure parameter-driven products with instant VAT-inclusive pricing and volume discounts
- design inside the real print area, or upload artwork (PDF, SVG, AI, PNG)
- merge CSV data for numbered or personalised runs
- pay, approve versioned proofs, track orders, download invoices and reorder in one click

**Admins** run production from a console with:
- the QUOTE → ORDER → ARTWORK → PROOF → PRODUCTION → COMPLETED pipeline
- print-ready files generated on the server, named `OrderID_ProductType_Date_Output`
- a searchable job database, archive, reports and a Xero-ready export

| | |
|---|---|
| **Backend** | Node 20+, Express 5, **Supabase Postgres** (`pg`, versioned SQL migrations, RLS on), **Cloudinary** private file storage, Zod 4, JWT (httpOnly cookie), sharp + pdfkit render engine, Stripe, nodemailer |
| **Frontend** | React 19, Vite 8, Tailwind CSS v4, TanStack Query 5, React Router 7, react-hook-form + Zod, custom component library |
| **Shared** | `@pressworks/shared`: pricing, configuration rules, text fitting and SVG layout, used by both apps |

## Quick start

```bash
# 1. install
cd backend && npm install && cd ../frontend && npm install && cd ..

# 2. configure the API: DATABASE_URL (Supabase), JWT_SECRET, Cloudinary keys
cp backend/.env.example backend/.env      # every key explained in notes/10-services-and-keys.md

# 3. create tables + demo data (WARNING: wipes data and files)
cd backend && npm run migrate && npm run seed

# 4. run (two terminals)
cd backend && npm run dev                 # http://localhost:5000/api/health
cd frontend && npm run dev                # http://localhost:5173
```

No Supabase or Cloudinary at hand? Use `DATABASE_URL=pglite://./.pg-data` (in-process Postgres) and `STORAGE_DRIVER=local`.

### Demo accounts (created by the seed)

| Role | Email | Password |
|---|---|---|
| Admin | admin@pressworks.dev | Admin@12345 |
| Customer | demo@pressworks.dev | Demo@12345 |

Payments use a clearly labelled **demo gateway** unless `PAYMENT_PROVIDER=stripe` and Stripe keys are set.

## Tests

```bash
cd backend && npm test && npm run lint      # 32 tests: pricing, API integration (PGlite), Cloudinary driver
cd frontend && npm test && npm run lint     # 17 unit tests
cd frontend && npm run build
```

## Documentation

Everything is in [`notes/`](notes/README.md):
- requirements traceability
- what was built
- architecture and how the parts connect
- the **documented database schema**
- API reference
- step-by-step flows
- design decisions
- setup
- interview Q&A
- **[Supabase / Cloudinary / Stripe / SMTP / Vercel setup](notes/10-services-and-keys.md)**

AI assistants: see [`AGENTS.md`](AGENTS.md), [`CLAUDE.md`](CLAUDE.md), [`backend/CLAUDE.md`](backend/CLAUDE.md) and [`frontend/CLAUDE.md`](frontend/CLAUDE.md).

## Structure

```
backend/   routes → middlewares → controllers → services → repositories → db (Supabase Postgres)
           render/ (PDF/PNG) · integrations/ (Stripe, Xero) · services/storageService (Cloudinary)
frontend/  features/{catalog,auth,designer,checkout,account,admin}; components/{ui,shared,layout}; services/; lib/
shared/    pricing.js · configuration.js · fitting.js · render.js · pipeline.js · units.js
notes/     project documentation
```

## AI-Assisted Engineering Workflow

AI is used here as an **engineering accelerator** rather than just a coding assistant. Repetitive implementation work is automated while keeping full human ownership over problem-solving, system design, integration, and quality assurance.

### Development Approach
1. **Architecture & Decomposition First:** Requirements are understood, technical decisions and system architecture are defined, and complex problems are broken down into small, manageable tasks before delegating implementation-heavy work to AI tools (such as Claude or ChatGPT).
2. **High-Context, Small-Iteration Prompting:** Instead of generic prompts, AI is given targeted context—existing code structure, technical constraints, and expected outcomes—and worked in small iterations to keep token usage lean and output predictable.
3. **Reusable Context & Documentation:** Project knowledge is persisted in [`notes/`](notes/README.md), [`AGENTS.md`](AGENTS.md), and scoped [`CLAUDE.md`](CLAUDE.md) files ([`backend/CLAUDE.md`](backend/CLAUDE.md), [`frontend/CLAUDE.md`](frontend/CLAUDE.md)) so AI never has to rediscover the entire codebase on every task.

### Engineering Ownership & Responsibilities
- **Requirements & Architecture:** Defining scope, system boundaries, tech stack, and shared contracts (`@pressworks/shared` for pricing, validation, fitting, and layout).
- **Task Breakdown & Context:** Splitting features into focused increments with clear constraints and acceptance criteria.
- **Integration:** Connecting modules, APIs, Supabase Postgres migrations, Cloudinary storage, Stripe/demo payments, and the server-side print-file render engine.
- **Review, Debugging & QA:** Reviewing all generated code, debugging edge cases, validating server-side role/security boundaries, checking performance, and running automated verification (`.claude/commands/verify.md` — Vitest with PGlite, ESLint/oxlint, and production builds).
