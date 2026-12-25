# EnterpriseX Observability & Backup Operations

## Endpoints

| Endpoint | Purpose | Content Type |
| :--- | :--- | :--- |
| `GET /health` | Process liveness probe | `application/json` |
| `GET /ready` | Config, database, and AI provider readiness | `application/json` |
| `GET /metrics` | Prometheus text-format metrics (`0.0.4`) | `text/plain; version=0.0.4` |

Every request propagates `x-request-id` across logs, error envelopes, and responses.

## Key Alert Thresholds

| Metric / Signal | Warning | Critical | Action |
| :--- | :--- | :--- | :--- |
| 5xx Error Rate (`http_requests_total{status=~"5.."}`) | > 1% over 5m | > 5% over 5m | Inspect structured JSON logs by `requestId` |
| Request Latency p95 (`http_request_duration_ms_bucket`) | > 500 ms | > 1000 ms | Check DB pool saturation and upstream AI timeouts |
| AI Fallback Spike (`ai_requests_total{fallback="true"}`) | > 10% over 10m | > 30% over 10m | Verify LLM provider key/latency or toggle `AI_ENABLED=false` |
| Failed P2P Workflows (`p2p_workflows_total{state="COMPENSATED"}`) | > 2 per hour | > 10 per hour | Audit downstream ledger/stock failures |

## Backup Retention & Restore Verification

- **Retention Schedule:**
  - Hourly incremental / daily full `pg_dump` retained for **14 days**
  - Weekly snapshots retained for **90 days**
  - Monthly snapshots retained for **1 year** (financial compliance)
- **Scripts (`infra/scripts/`):**
  - `backup-postgres.sh` / `backup-postgres.ps1`: generates timestamped dump + `.sha256` checksum using `DATABASE_URL` or `PGHOST`/`PGUSER`/`PGDATABASE` from environment variables.
  - `restore-postgres.sh`: verifies SHA-256 checksum before restoring via `psql -v ON_ERROR_STOP=1`.
- **Restore Verification Checklist:**
  1. Verify `.sha256` checksum passes cleanly.
  2. Restore into an isolated staging database first.
  3. Confirm row counts across `organizations`, `journal_entries`, `stock_ledger_movements`, and `ai_document_chunks`.
  4. Verify `GET /ready` returns `200` with `database: "configured"`.
