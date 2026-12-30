# EnterpriseX API & MCP Specifications

This directory contains the machine-readable API contracts for **EnterpriseX**:

- [openapi.yaml](openapi.yaml) — OpenAPI 3.1.0 specification for `apps/api` (Core ERP, Auth, Workflows, Agent Orchestrator, Integrations, MCP)
- [enterprisex.postman_collection.json](enterprisex.postman_collection.json) & [enterprisex.postman_environment.json](enterprisex.postman_environment.json) — Postman collection and local environment
- [mcp-tools.json](mcp-tools.json) — Machine-readable catalog of allowlisted MCP tools matching `apps/api/src/modules/mcp/registry.ts`

## Importing into Postman

1. Open Postman and import `docs/api/enterprisex.postman_collection.json` and `docs/api/enterprisex.postman_environment.json`.
2. Select the **EnterpriseX Local** environment (`baseUrl=http://localhost:4000`, `financeServiceUrl=http://localhost:8000`).
3. Run **Auth → Login** and copy the returned `accessToken` into the `token` environment variable.

## Validating Specs Locally

```bash
node -e "JSON.parse(require('fs').readFileSync('docs/api/enterprisex.postman_collection.json','utf8')); JSON.parse(require('fs').readFileSync('docs/api/enterprisex.postman_environment.json','utf8')); JSON.parse(require('fs').readFileSync('docs/api/mcp-tools.json','utf8')); console.log('JSON_SPECS_VALID');"
```

## AI & Agentic Request Sequence

```mermaid
sequenceDiagram
  autonumber
  participant U as Authenticated User (Web)
  participant API as Express API & Security Guard
  participant RET as pgvector Retrieval (Tenant+Role)
  participant AGT as Agentic Graph / MCP Executor
  participant HITL as Human Approver

  U->>API: POST /api/v1/ai/assist or /agent/p2p/run (JWT + x-request-id)
  API->>API: Verify JWT, RBAC, Rate Limit & Prompt-Injection Filter
  API->>RET: Search chunks (tenant_id, allowed_roles, active)
  RET-->>API: Grounded citations & sanitized snippets
  API->>AGT: Plan & execute allowlisted read tools (Zod-validated)
  AGT-->>U: Pause at AWAITING_APPROVAL (checkpoint saved)
  HITL->>API: POST /api/v1/agent/p2p/:id/approve (approvalToken)
  API->>AGT: Resume from checkpoint -> post balanced journal & audit
  API-->>U: Final structured response + citations + correlationId
```
