import { describe, it, expect, beforeAll } from "vitest";
import request from "supertest";
import { app } from "../app";
import { AiOrchestrator } from "../modules/ai/orchestrator";
import { LlmProvider } from "../modules/ai/provider";

describe("EnterpriseX Core API", () => {
  let adminToken = "";

  beforeAll(async () => {
    const loginRes = await request(app)
      .post("/api/v1/auth/login")
      .send({ role: "erp_admin", tenantId: "tenant-alpha" });
    adminToken = loginRes.body.data.accessToken;
  });

  describe("Health, Readiness & Correlation ID", () => {
    it("returns /health and /ready with x-request-id propagation", async () => {
      const healthRes = await request(app)
        .get("/health")
        .set("x-request-id", "req-test-123");

      expect(healthRes.status).toBe(200);
      expect(healthRes.headers["x-request-id"]).toBe("req-test-123");
      expect(healthRes.body.status).toBe("ok");
      expect(healthRes.body.requestId).toBe("req-test-123");

      const readyRes = await request(app).get("/ready");
      expect(readyRes.status).toBe(200);
      expect(readyRes.body.status).toBe("ready");
      expect(readyRes.headers["x-request-id"]).toBeTruthy();
    });
  });

  describe("Domain APIs — Main Success Paths", () => {
    it("creates a vendor, creates a PO, posts a balanced journal entry, and fetches reporting KPIs", async () => {
      // 1. Create Vendor
      const vendorRes = await request(app)
        .post("/api/v1/procurement/vendors")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          name: "Titan Aerospace Forgings",
          category: "Metals & Alloys",
          email: "ap@titanaero.com",
          paymentTerms: "Net 30",
          country: "United States",
        });

      expect(vendorRes.status).toBe(201);
      expect(vendorRes.body.success).toBe(true);
      expect(vendorRes.body.data.code).toMatch(/^VND-/);

      const vendorId = vendorRes.body.data.id;

      // 2. Create Purchase Order
      const poRes = await request(app)
        .post("/api/v1/procurement/purchase-orders")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          vendorId,
          warehouse: "WH-NYC-01",
          expectedDate: "2027-01-15",
          lines: [
            {
              sku: "SKU-5001",
              description: "Titanium Bulkhead Plate",
              qty: 5,
              unitPrice: 1200,
            },
          ],
        });

      expect(poRes.status).toBe(201);
      expect(poRes.body.data.totalAmount).toBe(6000);
      expect(poRes.body.data.poNumber).toMatch(/^PO-/);

      // 3. Create Balanced Journal Entry
      const jeRes = await request(app)
        .post("/api/v1/finance/journal-entries")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          memo: "Accrual for Titan Aerospace Forgings",
          sourceModule: "Procurement",
          lines: [
            { accountCode: "1300", accountName: "Inventory Valuation", debit: 6000, credit: 0 },
            { accountCode: "2100", accountName: "Accounts Payable", debit: 0, credit: 6000 },
          ],
        });

      expect(jeRes.status).toBe(201);
      expect(jeRes.body.data.entryNumber).toMatch(/^JE-/);

      // 4. Fetch Reporting KPIs
      const kpiRes = await request(app)
        .get("/api/v1/reporting/kpis")
        .set("Authorization", `Bearer ${adminToken}`);
      expect(kpiRes.status).toBe(200);
      expect(kpiRes.body.data.cashPosition).toBeGreaterThan(0);
      expect(kpiRes.body.data.openPoTotal).toBeGreaterThanOrEqual(6000);
    });
  });

  describe("Validation & Error Handling", () => {
    it("rejects unbalanced journal entry and missing required fields with 400", async () => {
      const unbalancedRes = await request(app)
        .post("/api/v1/finance/journal-entries")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          memo: "Unbalanced test entry",
          lines: [
            { accountCode: "1100", accountName: "Cash", debit: 1000, credit: 0 },
            { accountCode: "2100", accountName: "Accounts Payable", debit: 0, credit: 500 },
          ],
        });

      expect(unbalancedRes.status).toBe(400);
      expect(unbalancedRes.body.success).toBe(false);
      expect(unbalancedRes.body.error.code).toBe("VALIDATION_ERROR");

      const invalidVendorRes = await request(app)
        .post("/api/v1/procurement/vendors")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ name: "A" });

      expect(invalidVendorRes.status).toBe(400);
      expect(invalidVendorRes.body.error.code).toBe("VALIDATION_ERROR");
    });

    it("returns safe 404 with no stack trace for unknown resource or route", async () => {
      const missingPo = await request(app)
        .get("/api/v1/procurement/purchase-orders/PO-DOES-NOT-EXIST")
        .set("Authorization", `Bearer ${adminToken}`);

      expect(missingPo.status).toBe(404);
      expect(missingPo.body.success).toBe(false);
      expect(missingPo.body.error.code).toBe("PO_NOT_FOUND");
      expect(missingPo.body.stack).toBeUndefined();

      const missingRoute = await request(app).get("/api/v1/non-existent-endpoint");
      expect(missingRoute.status).toBe(404);
      expect(missingRoute.body.error.code).toBe("ROUTE_NOT_FOUND");
    });
  });

  describe("AI Orchestration & Graceful Degradation", () => {
    it("returns deterministic mock response with promptVersion and correlationId", async () => {
      const res = await request(app)
        .post("/api/v1/ai/assist")
        .set("Authorization", `Bearer ${adminToken}`)
        .set("x-request-id", "ai-corr-001")
        .send({
          query: "Summarize pending PO approvals over $10k",
          module: "procurement",
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.promptVersion).toBe("po-summary@v1.0.0");
      expect(res.body.data.correlationId).toBe("ai-corr-001");
      expect(res.body.data.citations).toContain("PO-2026-0841");

      const metaRes = await request(app)
        .get("/api/v1/ai/metadata")
        .set("Authorization", `Bearer ${adminToken}`);
      expect(metaRes.status).toBe(200);
      expect(metaRes.body.data.length).toBeGreaterThan(0);
    });

    it("rejects invalid AI assist payload with 400", async () => {
      const res = await request(app)
        .post("/api/v1/ai/assist")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ query: "x", module: "procurement" });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe("VALIDATION_ERROR");
    });

    it("handles provider timeout safely without crashing", async () => {
      const orchestrator = new AiOrchestrator();
      const slowProvider: LlmProvider = {
        name: "slow-mock",
        async generate() {
          await new Promise((resolve) => setTimeout(resolve, 150));
          return {
            content: "late",
            citations: [],
            tokenEstimate: 1,
            provider: "slow-mock",
            model: "test",
          };
        },
      };

      await expect(
        orchestrator.assist(
          { query: "Test timeout", module: "dashboard" },
          "corr-timeout-1",
          { provider: slowProvider, timeoutMs: 25, maxRetries: 0 }
        )
      ).rejects.toMatchObject({
        statusCode: 504,
        code: "AI_PROVIDER_TIMEOUT",
      });
    });

    it("degrades gracefully with 503 when AI_ENABLED=false while core APIs keep working", async () => {
      const orchestrator = new AiOrchestrator();

      await expect(
        orchestrator.assist(
          { query: "Summarize KPIs", module: "dashboard" },
          "corr-disabled-1",
          { aiEnabled: false }
        )
      ).rejects.toMatchObject({
        statusCode: 503,
        code: "AI_DISABLED",
      });

      // Core ERP API remains 100% operational
      const coreRes = await request(app)
        .get("/api/v1/reporting/kpis")
        .set("Authorization", `Bearer ${adminToken}`);
      expect(coreRes.status).toBe(200);
      expect(coreRes.body.success).toBe(true);
    });
  });
});
