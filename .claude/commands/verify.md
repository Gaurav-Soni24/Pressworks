---
description: Run every test, lint and build for backend and frontend and report the results
---

Run these from the repository root and report a short pass/fail table (with the failing output if anything fails). Do not fix anything unless I ask.

1. `cd backend && npm test`
2. `cd backend && npm run lint`
3. `cd frontend && npm test`
4. `cd frontend && npm run lint`
5. `cd frontend && npm run build`

Also run `git status --short` and flag any `.env` file (other than `.env.example`) that would be committed.
