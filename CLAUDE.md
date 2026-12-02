# CLAUDE.md

@AGENTS.md

## Claude Code specifics

- Package-level guides load automatically when you work in a folder: `backend/CLAUDE.md` and `frontend/CLAUDE.md`.
- Project settings live in `.claude/settings.json` (shared, committed). Personal overrides go in `.claude/settings.local.json` (gitignored).
- `/verify` (in `.claude/commands/verify.md`) runs every test, lint and build.
- The shell may be Git Bash or PowerShell on Windows. Prefer the npm scripts above over ad-hoc commands.
- When unsure whether a change matches the PRD, check `notes/01-requirements.md` first. Where the PRD is silent, record the decision in `notes/07-decisions-and-tradeoffs.md`.
