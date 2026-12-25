# EnterpriseX Infrastructure & Containerized Runtime

Containerized multi-service setup for **EnterpriseX** (`postgres` with `pgvector`, `redis`, `finance-service`, `api`, and `web`) on an isolated `enterprisex-net` bridge network.

## Quick Start

```bash
# Start full stack (build images and run in background)
docker compose -f infra/docker-compose.yml --env-file infra/.env.example up --build -d

# Start with production-like overrides (hides DB/Redis host ports & sets unless-stopped)
docker compose -f infra/docker-compose.yml -f infra/docker-compose.prod.yml --env-file infra/.env.example up --build -d
```

## Operations & Verification

```bash
# View service status and healthchecks
docker compose -f infra/docker-compose.yml ps

# Tail logs across all services
docker compose -f infra/docker-compose.yml logs -f

# Run database migrations against the containerized Postgres instance
docker compose -f infra/docker-compose.yml exec api npm run db:migrate --workspace=apps/api

# Stop and remove containers (preserves postgres_data & redis_data volumes)
docker compose -f infra/docker-compose.yml down
```

## Safely Disabling AI Features

To run EnterpriseX in deterministic non-AI / offline mode, set in `infra/.env` (or pass via environment):

```env
AI_ENABLED=false
LLM_PROVIDER=mock
EMBEDDING_PROVIDER=mock
NEXT_PUBLIC_AI_ENABLED=false
```

All Procurement, Inventory, Sales, Invoicing, Finance, and Workflow APIs remain 100% operational.
