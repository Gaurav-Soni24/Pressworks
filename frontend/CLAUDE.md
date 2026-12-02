# frontend/CLAUDE.md — React SPA

React 19 · Vite 8 · Tailwind CSS v4 · TanStack Query 5 · React Router 7 · react-hook-form + Zod · axios. Deployed as a static build on **Vercel**. Read the root `AGENTS.md` first.

## Structure

```
src/
├── routes/AppRoutes.jsx      lazy routes + guards (RequireAuth, RequireRole, GuestOnly)
├── features/<domain>/        catalog · auth · designer · checkout · account · admin
│   └── pages/ components/ hooks/ lib/
├── components/ui/            the custom design system (Button, Form fields, Modal, Toast, Tabs, Table, Badge, Panel, …)
├── components/shared/        cross-feature pieces (Artwork SVG renderer, Pipeline tracker, PriceSummary, FileDropzone, …)
├── components/layout/        PublicLayout, AccountLayout, AdminLayout
├── services/index.js         EVERY HTTP call (authApi, catalogApi, assetApi, designApi, orderApi, adminApi)
├── lib/                      api.js (axios + ApiError), queryClient.js (query keys), format.js, textMeasure.js, cn.js
├── context/AuthContext.jsx   session = GET /auth/me; the server decides the role
└── styles/index.css          Tailwind v4 @theme tokens: colours, fonts, radii, shadows, motion
```

Import alias: `@/` = `src/`.

## Rules

- **Components never build URLs or call axios.** Add a function to `services/index.js` and use it via `useQuery(keys.x, …)` / `useMutation`. After a mutation, invalidate the matching keys from `lib/queryClient.js`.
- **Use the design system.** Reach for `components/ui` (exported from `components/ui/index.js`) before writing a new primitive. Use theme tokens (`bg-paper`, `text-ink`, `bg-accent`, `font-display`, …), never raw hex values. The look is "boutique industrial": warm paper base, ink text, one vermilion accent for every call to action (PRD §12).
- **Editorial vocabulary.** For storefront pages, compose with `components/shared/Editorial.jsx` (`SectionHead`, `Reveal`, `CropMarks`, `RegMark`, `Marquee`), the `text-display-0/1/2` sizes and the mono meta rule at the top of the page. Use real gallery imagery via `features/catalog/hooks/useWorkImages.js`; never stock photos. Admin stays dense and uses the same tokens. See `notes/07-decisions-and-tradeoffs.md` §7.4.
- **Mobile-first** (PRD §13): build the small-screen layout first and add `sm:`/`md:`/`lg:` for larger.
  - Base styles are the phone styles: tap targets of at least 44px and input text of at least 16px.
  - Tighten density only with `dense:` (wide screen and fine pointer), never with `sm:`.
  - Never hide an action or price below a breakpoint without a phone equivalent.
  - Test at 320 and 375 px.
- **Pricing, validation, text fitting and SVG layout come from `@pressworks/shared`.** Never re-implement them. The browser price is a preview; the server recomputes it.
- **Money** arrives as integer pence. Display it with `money()` from `lib/format.js`. Sizes are millimetres.
- **Auth** uses an httpOnly cookie, so tokens are never stored in JS. Route guards are UX only; the API enforces roles. Customers must never see production-file UI (PRD §10).
- Redirects after login only accept same-site relative paths (see `__tests__/auth-redirect.test.js`).
- Every page is lazy-loaded. Keep heavy code (the designer) inside its feature so it stays out of the main chunk.
- Forms: react-hook-form + a Zod schema. Show server field errors from `ApiError.errors`.

## API in dev vs prod

- Dev: Vite proxies `/api` → `VITE_API_PROXY` (default `http://localhost:5000`). No `.env` needed.
- Prod (Vercel): `vercel.json` rewrites `/api/*` to the API host, keeping the cookie first-party, and falls back to `index.html` for client routes. Set `VITE_API_URL` only if not using the rewrite. See `notes/10-services-and-keys.md §6`.

## Checks

`npm test` (Vitest, `src/__tests__`), `npm run lint` (oxlint), `npm run build`. All three must pass before a change is done.
