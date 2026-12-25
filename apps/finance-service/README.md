# EnterpriseX Finance Processing & AI Data Pipeline

Python/FastAPI microservice (`apps/finance-service`) providing deterministic `Decimal` financial calculations and an idempotent AI knowledge ingestion pipeline.

## Endpoints

- `GET /health`, `GET /ready`
- **Finance (`/api/v1/finance/*`):**
  - `POST /api/v1/finance/journal/validate` — double-entry balance & closed-period validation
  - `POST /api/v1/finance/tax/calculate` — exclusive, inclusive, zero-rated, multi-rate tax engine (`ROUND_HALF_UP`)
  - `POST /api/v1/finance/reconcile` — ledger vs. bank statement matching, variance & duplicate detection
  - `POST /api/v1/finance/export` — deterministic CSV & JSON report exports
- **Knowledge Pipeline (`/api/v1/pipeline/*`):**
  - `POST /api/v1/pipeline/run` — batch ingestion, normalization, chunking & deduplication
  - `GET /api/v1/pipeline/status` — indexed chunk count and last run metrics

## Sample Dataset Provenance & Limitations (`data/v1/erp_knowledge.json`)

- **Provenance:** Synthetic ERP operational documents mirroring EnterpriseX Procurement, Inventory, and Governance entities.
- **Transformations:** Whitespace normalization, required-field validation, SHA-256 `content_hash` deduplication, and 350-character deterministic chunking preserving `tenant_id`, `allowed_roles`, and `source_ref`.
- **Limitations:** In-memory chunk storage is used for local/test runs; production deployments persist chunks into PostgreSQL `pgvector` (`ai_document_chunks`).

## Local Setup & Commands

```bash
cd apps/finance-service
python -m venv .venv
# Windows PowerShell: .venv\Scripts\Activate.ps1
pip install -r requirements.txt
pytest -v
python scripts/benchmark_finance.py
uvicorn app.main:app --reload --port 8001
```
