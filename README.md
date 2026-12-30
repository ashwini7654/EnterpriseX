# EnterpriseX ERP

EnterpriseX is an integrated **Finance, Procurement, Inventory & Sales** Enterprise Resource Planning (ERP) platform built as a modular monorepo with bounded AI/agentic capabilities.

## Architecture Overview

```text
enterprisex/
├── apps/
│   ├── web/               # Next.js (App Router) ERP frontend, RBAC shell & AI Copilot (:3000)
│   ├── api/               # Express.js Core ERP API, BullMQ worker & AI/MCP orchestrator (:4000)
│   └── finance-service/   # Python/FastAPI finance engine, analytics & retrieval service (:8000)
├── infra/                 # PostgreSQL + pgvector migrations, Docker Compose & Caddy TLS proxy
├── docs/                  # Architecture/ER diagrams, OpenAPI/Postman specs, security & ops runbooks
├── prompts/               # Versioned prompts, agent graphs & golden evaluation datasets
└── scripts/               # Prompt & AI harness evaluation scripts
```

See [docs/architecture.md](docs/architecture.md) for system architecture, database ER, P2P compensation, and AI sequence diagrams.

## Core ERP Modules & Personas

- **6 RBAC Personas:** `Procurement Officer`, `Warehouse Operator`, `Sales User`, `Finance Officer`, `Department Manager`, and `ERP Administrator`.
- **Modules:** Executive Dashboard (`/dashboard`), Procurement (`/procurement/*`), Inventory (`/inventory/*`), Sales & Invoicing (`/sales/*`), Finance & GL (`/finance/*`), Approvals (`/approvals`), Reports (`/reports`), Audit Trail (`/audit-trail`), and AI Copilot.

## Prerequisites & Local Setup

- **Node.js** `>=20` (tested on Node 22) and **npm**
- **Python** `>=3.11` (for `apps/finance-service`)
- **Docker & Docker Compose** (for PostgreSQL 16 + pgvector and Redis 7)

1. **Copy environment variables:**
   ```bash
   cp .env.example .env
   cp infra/.env.example infra/.env
   ```

2. **Install dependencies:**
   ```bash
   npm ci
   pip install -r apps/finance-service/requirements.txt
   ```

3. **Run database migrations (when `DATABASE_URL` is configured):**
   ```bash
   npm run db:migrate
   ```

4. **Start services locally:**
   ```bash
   npm run dev:api      # Express API on :4000
   npm run dev          # Next.js UI on :3000
   uvicorn app.main:app --app-dir apps/finance-service --port 8000
   ```

5. **Run with Docker Compose:**
   ```bash
   docker compose -f infra/docker-compose.yml --env-file infra/.env.example up --build
   # Production with Caddy HTTPS reverse proxy (internal DB/Redis ports unexposed):
   docker compose -f infra/docker-compose.yml -f infra/docker-compose.prod.yml --env-file infra/.env.example up -d
   ```

## Testing & Quality Commands

| Command | Description |
| :--- | :--- |
| `npm run test` | Run `apps/web` Vitest + React Testing Library suite |
| `npm run test:api` | Run `apps/api` Vitest + Supertest suite |
| `npm run test:e2e` | Run Playwright E2E suite against live Next.js + Express |
| `pytest -v apps/finance-service/tests` | Run Python finance, pipeline, analytics & retrieval tests |
| `npm run eval:prompts` | Validate versioned prompt artifacts |
| `npm run eval:harness` | Run 12-case AI safety & groundedness evaluation harness |
| `npm run typecheck && npm run typecheck:api` | Run TypeScript type checks across web and API |
| `npm run lint && npm run lint:api` | Run ESLint across web and API |

## Documentation & Submission Evidence

- [Architecture, ER & Sequence Diagrams](docs/architecture.md)
- [OpenAPI 3.1 Specification](docs/api/openapi.yaml) & [Postman Collection](docs/api/enterprisex.postman_collection.json)
- [AI Threat Model & Security Controls](docs/security/ai-threat-model.md)
- [Observability, Backups & Production Readiness](docs/ops/production-readiness.md)
- [Incident Simulation Playbooks](docs/ops/incidents/INC-01-llm-provider-outage.md)

## Mocks, Stubs & Known Limitations

| Component | Current Implementation | Production Upgrade Path |
| :--- | :--- | :--- |
| **LLM & Embeddings (`apps/api`, `apps/finance-service`)** | Deterministic `MockLlmProvider` / `MockRetrieverProvider` by default (`LLM_PROVIDER=mock`), plus `OpenAiCompatibleProvider` when `LLM_API_KEY` is supplied. | Set `LLM_PROVIDER=openai-compatible` and provide server-side `LLM_API_KEY` via secret manager. |
| **Email & Vendor Webhooks (`apps/api/src/modules/integrations/`)** | `SandboxEmailAdapter` logs deliveries in-memory; `vendorWebhook` verifies real HMAC-SHA256 signatures and idempotency keys. | Swap `SandboxEmailAdapter` with SMTP/SES/SendGrid client. |
| **Database & Queue Fallback (`apps/api`)** | `userRepository` and `dbManager` connect to PostgreSQL when `DATABASE_URL` is configured and fall back cleanly to in-memory stores for zero-dependency unit tests; `erpJobQueue` supports Redis/BullMQ with in-memory fallback. | Configure `DATABASE_URL` (PostgreSQL 16 + `pgvector`) and `REDIS_URL` in `.env` or Docker Compose. |
