# EnterpriseX Database & pgvector Architecture

This directory contains the idempotent PostgreSQL + `pgvector` schema migrations and deterministic demo seed data for **EnterpriseX**.

## Entity Ownership & Migration Order

| Migration | Tables | Owning Domain / Service |
| :--- | :--- | :--- |
| `001_core_org_and_rbac.sql` | `organizations`, `branches`, `departments`, `warehouses`, `roles`, `permissions`, `role_permissions`, `users`, `audit_trail` | Core Auth & Governance (`apps/api`) |
| `002_finance_and_ledger.sql` | `chart_of_accounts`, `financial_periods`, `journal_entries`, `journal_entry_lines` | Finance & Ledger (`apps/api` / `apps/finance-service`) |
| `003_procurement_inventory_sales.sql` | `vendors`, `items`, `purchase_orders`, `purchase_order_lines`, `goods_receipts`, `stock_ledger_movements`, `sales_orders`, `sales_order_lines`, `invoices`, `payments`, `approvals` | Procurement, Inventory & Sales (`apps/api`) |
| `004_ai_pgvector_retrieval.sql` | `ai_documents`, `ai_document_chunks` | AI Retrieval & Copilot (`apps/api`) |

## Transaction Boundaries & Concurrency Control

1. **Double-Entry Ledger Balance:**
   - Every `journal_entries` posting executes inside an explicit `BEGIN ... COMMIT` transaction (`withTransaction`).
   - Line-level `CHECK` constraints forbid negative amounts or dual-sided (both debit & credit > 0) lines.
   - Application-level invariant `assertBalancedLedgerLines` verifies `SUM(debit) == SUM(credit) > 0` before commit; any mismatch triggers `ROLLBACK`.
2. **Duplicate Invoice Prevention:**
   - `invoices` enforces `UNIQUE (organization_id, invoice_number)` and `UNIQUE (organization_id, idempotency_key)` so retries or concurrent requests cannot post duplicate customer invoices.
3. **Stock Movement & Financial Period Serialization:**
   - Stock adjustments and period lock transitions acquire row-level locks via `SELECT ... FOR UPDATE` on the target warehouse/SKU or `financial_periods` row inside `withTransaction` to prevent lost updates or posting into a newly locked period.

## AI Retrieval Access-Control & Retention Design

- **Mandatory Metadata Filtering:** Every similarity search against `ai_document_chunks` **must** filter by:
  - `tenant_id = $1` (strict multi-tenant isolation)
  - `allowed_roles && ARRAY[$2]::text[]` (GIN-indexed RBAC role intersection)
  - `deleted_at IS NULL AND revoked_at IS NULL` (instant exclusion of soft-deleted or revoked documents)
  - `(retention_until IS NULL OR retention_until > NOW())` (automatic retention enforcement)
- **Deduplication & Re-indexing:** `content_hash` (SHA-256) is stored on both `ai_documents` and `ai_document_chunks`. Re-ingestion skips unchanged content and replaces stale chunks atomically when `content_hash` changes.
- **Indexes:** HNSW cosine similarity index (`idx_ai_chunks_embedding_hnsw`) + GIN role array index (`idx_ai_chunks_allowed_roles_gin`) + partial active-tenant index (`idx_ai_chunks_tenant_active`).

## Running Migrations Locally

```bash
# 1. Ensure DATABASE_URL is set in .env
# 2. Apply all pending SQL migrations
npm run db:migrate
```
