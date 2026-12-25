## Summary & Scope
- **Domain Module:** (e.g., `web`, `api/procurement`, `finance-service`, `infra`, `prompts`)
- **Change Summary:**

## Schema Migration & Rollback Safety
- [ ] No schema changes, OR
- [ ] Migration is idempotent (`IF NOT EXISTS`) and ordered (`00X_*.sql`)
- **Rollback Plan:**

## Security & RBAC Impact
- [ ] Enforces `requireAuth`, `requirePermission`, and tenant/warehouse scope where applicable
- [ ] No secrets, tokens, or PII committed or logged

## Prompt / Agent Version Change (if applicable)
- [ ] Updated `prompts/manifest.json` and `prompts/CHANGELOG.md`
- **Before / After Example & Rationale:**

## Verification & Test Evidence
- [ ] `npm run typecheck` / `npm run typecheck:api`
- [ ] `npm run lint` / `npm run lint:api`
- [ ] `npm run test` / `npm run test:api` / `pytest -v`
- [ ] `npm run eval:prompts`
