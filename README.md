# EnterpriseX ERP

EnterpriseX is an integrated **Finance, Procurement, Inventory & Sales** Enterprise Resource Planning (ERP) platform built as a modular monorepo.

## Architecture Overview

```text
enterprisex/
├── apps/
│   ├── web/               # Next.js (App Router) ERP frontend, RBAC shell & AI Copilot
│   ├── api/               # Core ERP API service (placeholder for Stage 2)
│   └── finance-service/   # Dedicated Python/FastAPI double-entry ledger service (placeholder)
├── infra/                 # Infrastructure, Docker Compose & deployment configs (placeholder)
├── .env.example           # Safe environment variable template
└── package.json           # Root npm workspaces configuration
```

## Core ERP Modules

- **Executive Overview (`/dashboard`)**: Real-time KPI strip (Cash Position, Open POs, Inventory Value, AR/AP Aging, Pending Approvals), Revenue vs. Procurement Spend analytics, and cross-module activity.
- **Procurement (`/procurement/*`)**: Vendor directory, Purchase Order creation with line items & live totals, and Goods Receipt tracking.
- **Inventory (`/inventory/*`)**: Multi-warehouse utilization cards and searchable Stock Movement Ledger (receipts, issues, adjustments, valuations).
- **Sales (`/sales/*`)**: Order-to-cash tracker, Sales Invoices with 3-way matching indicators, and Payment recording.
- **Finance (`/finance/*`)**: Hierarchical Chart of Accounts, balanced Debit/Credit Journal Entries, and Financial Period lock management.
- **Governance (`/approvals`, `/reports`, `/audit-trail`, `/settings`)**: Interactive approval queue with role-based limits, financial/inventory reports, and searchable audit log timeline.
- **AI-Assisted ERP Copilot**: Context-aware slide-over assistant with source references, feedback controls, and graceful offline degradation.

## Role-Based Access Control (RBAC)

The frontend shell supports live role switching across 6 enterprise personas:
1. `Procurement Officer`
2. `Warehouse Operator`
3. `Sales User`
4. `Finance Officer`
5. `Department Manager`
6. `ERP Administrator`

## Local Setup

1. **Copy environment variables:**
   ```bash
   cp .env.example .env
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Run the frontend development server:**
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000) in your browser.

## Workspace Commands

| Command | Description |
| :--- | :--- |
| `npm run dev` | Start the `apps/web` Next.js development server |
| `npm run build` | Build `apps/web` for production |
| `npm run typecheck` | Run TypeScript type checking across `apps/web` |
| `npm run lint` | Run ESLint on `apps/web` |
| `npm run test` | Run Vitest + React Testing Library test suite |
