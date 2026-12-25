# Contributing to EnterpriseX

## Branch Naming Rules
All work must be developed on domain-driven feature branches branched from `dev` (or the active integration branch):
- `feat/<domain-scope>` (e.g., `feat/erp-shell-ui`, `feat/p2p-workflow-engine`)
- `fix/<domain-scope>` (e.g., `fix/journal-rounding`)
- `chore/<scope>` (e.g., `chore/governance-prompts`)

## Protected `main` Policy
- Direct pushes to `main` are prohibited.
- All changes require a Pull Request with CODEOWNERS approval and passing CI checks (`typecheck`, `lint`, `test`, `build`, `eval:prompts`).

## Semantic Release Tagging
- Releases follow Semantic Versioning (`vMAJOR.MINOR.PATCH`, e.g., `v1.0.0`).
- Conventional Commits (`feat(...)`, `fix(...)`, `chore(...)`, `docs(...)`) are required on all commits.

## Database Migration Sequencing
- Place SQL migrations in `infra/db/migrations/` with zero-padded 3-digit prefixes (`001_...sql`, `002_...sql`).
- Migrations must be idempotent and never mutate previously applied migration files.
