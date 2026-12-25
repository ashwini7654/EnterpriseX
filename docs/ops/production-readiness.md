# EnterpriseX Production Readiness Sign-Off

Use this checklist before merging release candidates into `main` and tagging a semantic release (`v1.0.0`).

## 1. Security & RBAC
- [x] HS256 JWT verification (`requireAuth`), refresh rotation, and token revocation active (`/api/v1/auth/*`).
- [x] Role & scope enforcement (`requirePermission`, `requireWarehouseScope`) and approval-limit checks (`403 APPROVAL_LIMIT_EXCEEDED`) verified.
- [x] AI prompt-injection filter, PII/secret redaction, sliding-window rate limiter (`429`), and HITL confirmation gate (`428`) active.
- [x] Threat model documented in `docs/security/ai-threat-model.md`.

## 2. Data, Migrations & pgvector Isolation
- [x] Ordered, idempotent SQL migrations (`001`–`004`) in `infra/db/migrations/` with `pgvector` HNSW & GIN indexes.
- [x] Double-entry balance invariants (`SUM(debit) = SUM(credit)`) and duplicate invoice idempotency guards enforced.
- [x] Mandatory `tenant_id`, `allowed_roles`, `deleted_at IS NULL`, and `revoked_at IS NULL` filtering verified.

## 3. Runtime & Docker Infrastructure
- [x] Non-root multi-stage Dockerfiles for `apps/api`, `apps/web`, and `apps/finance-service` with `HEALTHCHECK`s.
- [x] Isolated `enterprisex-net` bridge network in `infra/docker-compose.yml` and hardened `infra/docker-compose.prod.yml` override.
- [x] Zero `.env` secret files tracked in git; only `*.env.example` templates committed.

## 4. CI/CD & AI Quality Gates
- [x] GitHub Actions workflow `.github/workflows/ci.yml` covers `api-quality`, `web-quality`, `finance-service-quality`, `ai-eval-gate`, and `infra-validation`.
- [x] `npm run eval:prompts` and `npm run eval:harness` (12/12 cases, 100% pass rate) passing.

## 5. API & MCP Specifications
- [x] OpenAPI 3.1 (`docs/api/openapi.yaml`), Postman Collection + Environment, and `docs/api/mcp-tools.json` validated.

## 6. Observability, Backups & Incident Readiness
- [x] `GET /health`, `GET /ready`, `GET /metrics` (Prometheus `0.0.4`), and `x-request-id` correlation active.
- [x] Backup/restore scripts (`infra/scripts/backup-postgres.{sh,ps1}`, `restore-postgres.sh`) with SHA-256 verification.
- [x] Incident playbooks (`INC-01-llm-provider-outage.md`, `INC-02-p2p-journal-failure.md`) documented.
