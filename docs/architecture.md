# EnterpriseX Architecture & Data-Flow Diagrams

This document provides the architecture, database entity-relationship (ER), cross-module data-flow, and AI/agentic sequence diagrams required for EnterpriseX.

## 1. System Architecture

```mermaid
flowchart LR
  Client["Browser / API Client"] -->|HTTPS 443| Proxy["Caddy Reverse Proxy (TLS)"]
  Proxy -->|"/api/*, /health, /ready, /metrics"| API["Express Core ERP API (:4000)"]
  Proxy -->|"/*"| Web["Next.js App Router UI (:3000)"]
  API -->|"SQL + pgvector"| PG[("PostgreSQL 16 + pgvector")]
  API -->|"BullMQ Jobs"| Redis[("Redis 7")]
  Worker["BullMQ Background Worker"] -->|"Consume + DLQ"| Redis
  Worker -->|"Email / Index"| PG
  API -->|"REST / Pydantic"| Py["FastAPI Finance & Retrieval (:8000)"]
  Py -->|"Read/Analytics"| PG
```

## 2. Database Entity-Relationship (ER) Diagram

```mermaid
erDiagram
  organizations ||--o{ branches : has
  organizations ||--o{ warehouses : owns
  organizations ||--o{ users : employs
  roles ||--o{ users : assigned_to
  organizations ||--o{ vendors : registers
  vendors ||--o{ purchase_orders : receives
  warehouses ||--o{ purchase_orders : fulfills
  purchase_orders ||--|{ purchase_order_lines : contains
  purchase_orders ||--o{ goods_receipts : receives
  warehouses ||--o{ stock_ledger_movements : tracks
  organizations ||--o{ sales_orders : places
  sales_orders ||--o{ invoices : bills
  invoices ||--o{ payments : settles
  organizations ||--o{ chart_of_accounts : defines
  organizations ||--o{ financial_periods : manages
  financial_periods ||--o{ journal_entries : contains
  journal_entries ||--|{ journal_entry_lines : balances
  chart_of_accounts ||--o{ journal_entry_lines : posts_to
  organizations ||--o{ approvals : tracks
  organizations ||--o{ audit_trail : logs
  organizations ||--o{ ai_documents : indexes
  ai_documents ||--|{ ai_document_chunks : chunks
```

## 3. Cross-Module Purchase-to-Pay (P2P) & Compensation Flow

```mermaid
flowchart TD
  A["Create PO (Draft / Pending Approval)"] --> B{"Approval Limit Check"}
  B -->|"Exceeds Role Limit"| C["ESCALATED (403 + Audit Log)"]
  B -->|"Within Limit"| D["APPROVED -> GOODS_RECEIVED"]
  D --> E{"3-Way Invoice Match (<=1% variance)"}
  E -->|"Variance > 1%"| F["FAILED (422 INVOICE_MATCH_VARIANCE)"]
  E -->|"Matched"| G["Post Stock Ledger Movement"]
  G --> H{"Post Balanced Journal Entry"}
  H -->|"Success"| I["COMPLETED (Metrics + Audit)"]
  H -->|"Downstream Failure"| J["COMPENSATING: Reverse Journal -> Reverse Stock"]
  J --> K["COMPENSATED"]
```

## 4. AI Copilot & Agentic Workflow Sequence

```mermaid
sequenceDiagram
  autonumber
  actor User as ERP User
  participant UI as Next.js Copilot / UI
  participant API as Express API (:4000)
  participant Sec as RBAC + Prompt Guard
  participant Vec as pgvector Retrieval
  participant LLM as LLM Provider / Agent
  participant HitL as Human Approver

  User->>UI: Submit query or agentic P2P run
  UI->>API: POST /api/v1/ai/assist or /agent/p2p/run (JWT)
  API->>Sec: Verify JWT, RBAC, rate limit, prompt injection & PII redaction
  Sec->>Vec: Query ai_document_chunks (tenant_id + allowed_roles + active)
  Vec-->>API: Grounded chunks + source_ref citations
  API->>LLM: Execute versioned prompt / bounded tool calls
  alt Consequential Write Action
    LLM-->>API: Pause at AWAITING_APPROVAL checkpoint
    API-->>UI: Return runId + proposed posting
    HitL->>API: POST /api/v1/agent/p2p/:id/approve
    API->>API: Validate approver limit + post balanced journal
  end
  API-->>UI: Grounded response + citations + correlationId
```
