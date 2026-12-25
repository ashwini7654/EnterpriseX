import { describe, it, expect, beforeAll } from "vitest";
import request from "supertest";
import { app } from "../app";
import { DbClient } from "../db/client";
import { TransactionalInvoiceGuard } from "../db/transaction";
import { inventoryRepository } from "../modules/inventory/inventory.repository";
import { financeRepository } from "../modules/finance/finance.repository";
import { securityAuditService } from "../modules/auth/audit.service";

function createMockDbClient(): DbClient {
  return {
    async query() {
      return { rows: [], rowCount: 0, command: "", oid: 0, fields: [] } as never;
    },
  };
}

describe("EnterpriseX Edge-Case Regression Suite", () => {
  let adminToken = "";
  let mgrToken = "";
  let procNycToken = "";

  beforeAll(async () => {
    const adminRes = await request(app)
      .post("/api/v1/auth/login")
      .send({ role: "erp_admin", tenantId: "tenant-alpha" });
    adminToken = adminRes.body.data.accessToken;

    const mgrRes = await request(app)
      .post("/api/v1/auth/login")
      .send({ role: "department_manager", tenantId: "tenant-alpha" });
    mgrToken = mgrRes.body.data.accessToken;

    const procRes = await request(app)
      .post("/api/v1/auth/login")
      .send({
        role: "procurement_officer",
        tenantId: "tenant-alpha",
        warehouses: ["WH-NYC-01"],
      });
    procNycToken = procRes.body.data.accessToken;
  });

  it("rejects unbalanced multi-line journal entry with explicit error code", async () => {
    const res = await request(app)
      .post("/api/v1/finance/journal-entries")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        memo: "Multi-line unbalanced accrual",
        sourceModule: "Manual GL",
        lines: [
          { accountCode: "1300", accountName: "Inventory", debit: 1000, credit: 0 },
          { accountCode: "5000", accountName: "COGS", debit: 250, credit: 0 },
          { accountCode: "2100", accountName: "Accounts Payable", debit: 0, credit: 1200 },
        ],
      });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
  });

  it("prevents duplicate invoice posting with same idempotencyKey or (organization_id, invoice_number)", async () => {
    const client = createMockDbClient();
    const guard = new TransactionalInvoiceGuard();

    await guard.postInvoice(client, {
      id: "inv-edge-1",
      organizationId: "org-alpha",
      invoiceNumber: "INV-2026-8801",
      idempotencyKey: "idem-inv-8801",
      totalAmount: 4500,
    });

    // Same idempotencyKey
    await expect(
      guard.postInvoice(client, {
        id: "inv-edge-2",
        organizationId: "org-alpha",
        invoiceNumber: "INV-2026-8802",
        idempotencyKey: "idem-inv-8801",
        totalAmount: 4500,
      })
    ).rejects.toMatchObject({ statusCode: 409, code: "DUPLICATE_INVOICE" });

    // Same (organizationId, invoiceNumber)
    await expect(
      guard.postInvoice(client, {
        id: "inv-edge-3",
        organizationId: "org-alpha",
        invoiceNumber: "INV-2026-8801",
        idempotencyKey: "idem-inv-different",
        totalAmount: 4500,
      })
    ).rejects.toMatchObject({ statusCode: 409, code: "DUPLICATE_INVOICE" });
  });

  it("rejects 3-way invoice match exceeding 1% tolerance without posting stock or journal", async () => {
    const stockBefore = inventoryRepository.listMovements().length;
    const jeBefore = financeRepository.listJournalEntries().length;

    const createRes = await request(app)
      .post("/api/v1/workflows/p2p")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        idempotencyKey: "idem-edge-3way-fail",
        poNumber: "PO-2026-9501",
        vendorName: "Apex Precision Components",
        warehouse: "WH-NYC-01",
        sku: "SKU-1042",
        qty: 10,
        unitPrice: 100, // PO total = 1000
        invoiceAmount: 1050, // 5% variance > 1% tolerance
      });

    expect(createRes.status).toBe(201);
    const wfId = createRes.body.data.id;

    const advRes = await request(app)
      .post(`/api/v1/workflows/p2p/${wfId}/advance`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({});

    expect(advRes.status).toBe(422);
    expect(advRes.body.error.code).toBe("INVOICE_MATCH_VARIANCE");
    expect(inventoryRepository.listMovements().length).toBe(stockBefore);
    expect(financeRepository.listJournalEntries().length).toBe(jeBefore);
  });

  it("enforces exact approval boundary (limit succeeds, limit + 0.01 returns 403 and logs audit)", async () => {
    // Department Manager limit is $25,000.00
    const exactWf = await request(app)
      .post("/api/v1/workflows/p2p")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        idempotencyKey: "idem-edge-limit-exact",
        poNumber: "PO-2026-9502",
        vendorName: "Apex Precision Components",
        warehouse: "WH-NYC-01",
        sku: "SKU-1042",
        qty: 1,
        unitPrice: 25000,
      });

    const exactAdv = await request(app)
      .post(`/api/v1/workflows/p2p/${exactWf.body.data.id}/advance`)
      .set("Authorization", `Bearer ${mgrToken}`)
      .send({});
    expect(exactAdv.status).toBe(200);
    expect(exactAdv.body.data.state).toBe("COMPLETED");

    // Limit + 0.01 -> 403
    const overWf = await request(app)
      .post("/api/v1/workflows/p2p")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        idempotencyKey: "idem-edge-limit-over",
        poNumber: "PO-2026-9503",
        vendorName: "Apex Precision Components",
        warehouse: "WH-NYC-01",
        sku: "SKU-1042",
        qty: 1,
        unitPrice: 25000.01,
      });

    const overAdv = await request(app)
      .post(`/api/v1/workflows/p2p/${overWf.body.data.id}/advance`)
      .set("Authorization", `Bearer ${mgrToken}`)
      .send({});
    expect(overAdv.status).toBe(403);
    expect(overAdv.body.error.code).toBe("APPROVAL_LIMIT_EXCEEDED");

    // Also verify /approvals/:id/decision logs audit event on 403
    const aprRes = await request(app)
      .post("/api/v1/approvals/apr-1/decision")
      .set("Authorization", `Bearer ${mgrToken}`)
      .send({ decision: "Approved" });
    expect(aprRes.status).toBe(403);
    expect(
      securityAuditService
        .listAll()
        .some((a) => a.eventType === "APPROVAL_DECISION" && a.outcome === "403_LIMIT_EXCEEDED")
    ).toBe(true);
  });

  it("blocks unauthorized warehouse scope access with 403 SCOPE_FORBIDDEN", async () => {
    const res = await request(app)
      .get("/api/v1/inventory/stock-ledger?warehouse=WH-FRA-02")
      .set("Authorization", `Bearer ${procNycToken}`);

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe("SCOPE_FORBIDDEN");
  });

  it("produces zero duplicate side effects when replaying completed workflow or MCP write action", async () => {
    const stockBefore = inventoryRepository.listMovements().length;

    const wfCreate1 = await request(app)
      .post("/api/v1/workflows/p2p")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        idempotencyKey: "idem-edge-replay-wf",
        poNumber: "PO-2026-9504",
        vendorName: "Nordic Cloud",
        warehouse: "WH-NYC-01",
        sku: "SKU-9010",
        qty: 1,
        unitPrice: 1200,
      });
    const wfId = wfCreate1.body.data.id;

    await request(app)
      .post(`/api/v1/workflows/p2p/${wfId}/advance`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({});

    const stockAfterFirstAdvance = inventoryRepository.listMovements().length;
    expect(stockAfterFirstAdvance).toBe(stockBefore + 1);

    // Replay creation & advance with same idempotencyKey / completed ID
    const wfCreate2 = await request(app)
      .post("/api/v1/workflows/p2p")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        idempotencyKey: "idem-edge-replay-wf",
        poNumber: "PO-2026-9504",
        vendorName: "Nordic Cloud",
        warehouse: "WH-NYC-01",
        sku: "SKU-9010",
        qty: 1,
        unitPrice: 1200,
      });
    expect(wfCreate2.body.deduplicated).toBe(true);
    expect(wfCreate2.body.data.id).toBe(wfId);
    expect(inventoryRepository.listMovements().length).toBe(stockAfterFirstAdvance);

    // MCP write replay
    const mcpPayload = {
      toolName: "erp_export_journals",
      arguments: { format: "json" },
      approvalToken: "apr-edge-999",
      idempotencyKey: "idem-mcp-edge-1",
    };
    const mcp1 = await request(app)
      .post("/api/v1/mcp/execute")
      .set("Authorization", `Bearer ${adminToken}`)
      .send(mcpPayload);
    expect(mcp1.status).toBe(200);
    expect(mcp1.body.deduplicated).toBe(false);

    const mcp2 = await request(app)
      .post("/api/v1/mcp/execute")
      .set("Authorization", `Bearer ${adminToken}`)
      .send(mcpPayload);
    expect(mcp2.status).toBe(200);
    expect(mcp2.body.deduplicated).toBe(true);
  });
});
