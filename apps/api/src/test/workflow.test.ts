import { describe, it, expect, beforeAll } from "vitest";
import request from "supertest";
import { app } from "../app";
import { inventoryRepository } from "../modules/inventory/inventory.repository";
import { AgentWorkflowOrchestrator } from "../modules/agent/orchestrator";
import { executeAgentTool } from "../modules/agent/tools";

describe("Cross-Module P2P Workflow Engine & Stateful Agent Orchestrator", () => {
  let adminToken = "";
  let salesToken = "";

  beforeAll(async () => {
    const adminRes = await request(app)
      .post("/api/v1/auth/login")
      .send({ role: "erp_admin", tenantId: "tenant-alpha" });
    adminToken = adminRes.body.data.accessToken;

    const salesRes = await request(app)
      .post("/api/v1/auth/login")
      .send({ role: "sales_user", tenantId: "tenant-alpha" });
    salesToken = salesRes.body.data.accessToken;
  });

  it("completes happy-path P2P through approval, receipt, 3-way match, stock posting, and journal posting", async () => {
    const createRes = await request(app)
      .post("/api/v1/workflows/p2p")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        idempotencyKey: "idem-p2p-happy-1",
        poNumber: "PO-2026-9101",
        vendorName: "Apex Precision Components",
        warehouse: "WH-NYC-01",
        sku: "SKU-1042",
        qty: 10,
        unitPrice: 150,
      });

    expect(createRes.status).toBe(201);
    const wfId = createRes.body.data.id;

    const advRes = await request(app)
      .post(`/api/v1/workflows/p2p/${wfId}/advance`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ simulateJournalFailure: false });

    expect(advRes.status).toBe(200);
    expect(advRes.body.data.state).toBe("COMPLETED");
    expect(advRes.body.data.stockMovementId).toBeTruthy();
    expect(advRes.body.data.journalEntryId).toBeTruthy();
    expect(
      advRes.body.data.steps.map((s: { step: string }) => s.step)
    ).toEqual([
      "CREATE_DRAFT",
      "APPROVAL",
      "GOODS_RECEIPT",
      "THREE_WAY_MATCH",
      "STOCK_POSTING",
      "JOURNAL_POSTING",
      "COMPLETE",
    ]);
  });

  it("executes compensating rollback on journal posting failure and ends in COMPENSATED", async () => {
    const beforeMovements = inventoryRepository.listMovements().length;

    const createRes = await request(app)
      .post("/api/v1/workflows/p2p")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        idempotencyKey: "idem-p2p-comp-1",
        poNumber: "PO-2026-9102",
        vendorName: "Kestrel Robotics",
        warehouse: "WH-NYC-01",
        sku: "SKU-2201",
        qty: 2,
        unitPrice: 5000,
      });

    const wfId = createRes.body.data.id;

    const advRes = await request(app)
      .post(`/api/v1/workflows/p2p/${wfId}/advance`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ simulateJournalFailure: true });

    expect(advRes.status).toBe(200);
    expect(advRes.body.data.state).toBe("COMPENSATED");
    expect(advRes.body.data.compensatedActions.length).toBe(1);
    expect(advRes.body.data.compensatedActions[0]).toMatch(/^REVERSED_STOCK:/);

    // Stock ledger has both +2 receipt and -2 reversal, netting 0 net quantity change
    const movements = inventoryRepository.listMovements();
    expect(movements.length).toBe(beforeMovements + 2);
  });

  it("enforces idempotency on repeated P2P creation requests", async () => {
    const payload = {
      idempotencyKey: "idem-p2p-dedup-99",
      poNumber: "PO-2026-9103",
      vendorName: "Nordic Cloud",
      warehouse: "WH-NYC-01",
      sku: "SKU-9010",
      qty: 1,
      unitPrice: 2500,
    };

    const first = await request(app)
      .post("/api/v1/workflows/p2p")
      .set("Authorization", `Bearer ${adminToken}`)
      .send(payload);
    expect(first.status).toBe(201);
    expect(first.body.deduplicated).toBe(false);

    const second = await request(app)
      .post("/api/v1/workflows/p2p")
      .set("Authorization", `Bearer ${adminToken}`)
      .send(payload);
    expect(second.status).toBe(200);
    expect(second.body.deduplicated).toBe(true);
    expect(second.body.data.id).toBe(first.body.data.id);
  });

  it("pauses agentic workflow at AWAITING_APPROVAL and resumes after human approval", async () => {
    const runRes = await request(app)
      .post("/api/v1/agent/p2p/run")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        idempotencyKey: "idem-agent-1",
        poNumber: "PO-2026-0841",
      });

    expect(runRes.status).toBe(201);
    expect(runRes.body.data.currentNode).toBe("AWAITING_APPROVAL");
    expect(runRes.body.data.status).toBe("awaiting_approval");

    const runId = runRes.body.data.runId;

    const approveRes = await request(app)
      .post(`/api/v1/agent/p2p/${runId}/approve`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ decision: "approved" });

    expect(approveRes.status).toBe(200);
    expect(approveRes.body.data.currentNode).toBe("SUCCESS");
    expect(approveRes.body.data.status).toBe("success");
    expect(approveRes.body.data.approval.decision).toBe("approved");
    expect(approveRes.body.data.postedJournalRef).toMatch(/^JE-AGT-/);
  });

  it("respects maxIterations, rejects unauthorized tool calls, and degrades when AI_ENABLED=false", async () => {
    const orch = new AgentWorkflowOrchestrator();

    // 1. maxIterations bound
    expect(() =>
      orch.startRun({
        idempotencyKey: "idem-max-iter",
        tenantId: "tenant-alpha",
        poNumber: "PO-2026-0841",
        role: "erp_admin",
        maxIterations: 2,
      })
    ).toThrowError(/Exceeded maxIterations/);

    // 2. Unauthorized tool call rejected
    expect(() =>
      executeAgentTool(
        "propose_posting",
        { poNumber: "PO-2026-0841", amount: 1000 },
        "sales_user"
      )
    ).toThrowError(/lacks approvals:decide/);

    const unauthAgentRes = await request(app)
      .post("/api/v1/agent/p2p/run")
      .set("Authorization", `Bearer ${salesToken}`)
      .send({
        idempotencyKey: "idem-sales-denied",
        poNumber: "PO-2026-0841",
      });
    expect(unauthAgentRes.status).toBe(403);

    // 3. AI_ENABLED=false degrades safely while manual P2P workflow keeps working
    expect(() =>
      orch.startRun({
        idempotencyKey: "idem-ai-off",
        tenantId: "tenant-alpha",
        poNumber: "PO-2026-0841",
        role: "erp_admin",
        aiEnabledOverride: false,
      })
    ).toThrowError(/disabled by feature flag/);

    const manualStillWorks = await request(app)
      .post("/api/v1/workflows/p2p")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        idempotencyKey: "idem-manual-during-degraded-ai",
        poNumber: "PO-2026-9109",
        vendorName: "Apex Precision Components",
        warehouse: "WH-NYC-01",
        sku: "SKU-1042",
        qty: 1,
        unitPrice: 100,
      });
    expect(manualStillWorks.status).toBe(201);
  });
});
