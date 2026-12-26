import express from "express";
import cors from "cors";
import helmet from "helmet";
import { env } from "./config/env";
import { requestIdMiddleware } from "./middleware/requestId";
import { requestLoggerMiddleware } from "./middleware/logger";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler";
import { requireAuth, requirePermission } from "./middleware/auth";
import { dbManager } from "./db/client";
import {
  metricsMiddleware,
  metricsRegistry,
} from "./modules/observability/metrics";
import { authRouter } from "./modules/auth/auth.routes";
import { securityAuditService } from "./modules/auth/audit.service";
import { procurementRouter } from "./modules/procurement/procurement.routes";
import { inventoryRouter } from "./modules/inventory/inventory.routes";
import { salesRouter } from "./modules/sales/sales.routes";
import { invoicingRouter } from "./modules/invoicing/invoicing.routes";
import { financeRouter } from "./modules/finance/finance.routes";
import { approvalsRouter } from "./modules/approvals/approvals.routes";
import { reportingRouter } from "./modules/reporting/reporting.routes";
import { aiRouter } from "./modules/ai/ai.routes";
import { workflowRouter } from "./modules/workflow/routes";
import { agentRouter } from "./modules/agent/routes";
import { integrationsRouter } from "./modules/integrations/routes";
import { mcpRouter } from "./modules/mcp/routes";
import { jobsRouter } from "./modules/jobs/routes";

export function createApp() {
  const app = express();

  app.use(helmet());
  app.use(
    cors({
      origin: env.CORS_ORIGIN,
      credentials: true,
    })
  );
  app.use(express.json({ limit: "1mb" }));
  app.use(requestIdMiddleware);
  app.use(metricsMiddleware);
  app.use(requestLoggerMiddleware);

  // Health, Readiness & Prometheus Metrics
  app.get("/health", (req, res) => {
    res.json({
      status: "ok",
      service: "enterprisex-api",
      timestamp: new Date().toISOString(),
      requestId: req.requestId,
    });
  });

  app.get("/ready", (req, res) => {
    res.json({
      status: "ready",
      service: "enterprisex-api",
      checks: {
        config: "ok",
        database: dbManager.isConfigured() ? "configured" : "in-memory-fallback",
      },
      aiEnabled: env.AI_ENABLED,
      llmProvider: env.LLM_PROVIDER,
      requestId: req.requestId,
    });
  });

  app.get("/metrics", (_req, res) => {
    res.setHeader("Content-Type", "text/plain; version=0.0.4; charset=utf-8");
    res.status(200).send(metricsRegistry.render());
  });

  // Auth & Security Audit Trail
  app.use("/api/v1/auth", authRouter);
  app.get(
    "/api/v1/audit-trail",
    requireAuth,
    requirePermission("reporting", "read"),
    (req, res) => {
      res.json({
        success: true,
        data: securityAuditService.listAll(),
        requestId: req.requestId,
      });
    }
  );

  // Domain API v1
  app.use("/api/v1/procurement", procurementRouter);
  app.use("/api/v1/inventory", inventoryRouter);
  app.use("/api/v1/sales", salesRouter);
  app.use("/api/v1/invoicing", invoicingRouter);
  app.use("/api/v1/finance", financeRouter);
  app.use("/api/v1/approvals", approvalsRouter);
  app.use("/api/v1/reporting", reportingRouter);
  app.use("/api/v1/ai", aiRouter);
  app.use("/api/v1/workflows", workflowRouter);
  app.use("/api/v1/agent", agentRouter);
  app.use("/api/v1/integrations", integrationsRouter);
  app.use("/api/v1/mcp", mcpRouter);
  app.use("/api/v1/jobs", jobsRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

export const app = createApp();
