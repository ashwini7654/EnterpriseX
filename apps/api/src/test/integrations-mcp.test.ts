import { describe, it, expect, beforeAll } from "vitest";
import request from "supertest";
import { app } from "../app";
import { signWebhookPayload } from "../modules/integrations/vendorWebhook";
import { securityAuditService } from "../modules/auth/audit.service";

describe("EnterpriseX Integrations & MCP-Compatible Tool Adapter", () => {
  let adminToken = "";

  beforeAll(async () => {
    const res = await request(app)
      .post("/api/v1/auth/login")
      .send({ role: "erp_admin", tenantId: "tenant-alpha" });
    adminToken = res.body.data.accessToken;
  });

  describe("External Integrations", () => {
    it("sends email with retry log on transient failure and rejects invalid email with 400", async () => {
      const okRes = await request(app)
        .post("/api/v1/integrations/email/send")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          to: "billing@apexprecision.com",
          subject: "PO-2026-0841 Dispatch Notice",
          body: "Please confirm expected delivery date.",
          simulateTransientFailureOnce: true,
        });

      expect(okRes.status).toBe(201);
      expect(okRes.body.data.status).toBe("delivered");
      expect(okRes.body.data.attempts).toBe(2);

      const badRes = await request(app)
        .post("/api/v1/integrations/email/send")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          to: "not-an-email",
          subject: "Test",
          body: "Body",
        });

      expect(badRes.status).toBe(400);
      expect(badRes.body.error.code).toBe("VALIDATION_ERROR");
    });

    it("enforces allowed MIME types and blocks path traversal in document storage", async () => {
      const traversalRes = await request(app)
        .post("/api/v1/integrations/documents")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          filename: "../../etc/passwd",
          mimeType: "application/pdf",
          sizeBytes: 1024,
          entityType: "purchase_order",
          entityRef: "PO-2026-0841",
        });
      expect(traversalRes.status).toBe(400);
      expect(traversalRes.body.error.code).toBe("INVALID_STORAGE_KEY");

      const mimeRes = await request(app)
        .post("/api/v1/integrations/documents")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          filename: "script.exe",
          mimeType: "application/x-msdownload",
          sizeBytes: 1024,
          entityType: "invoice",
          entityRef: "INV-2026-5082",
        });
      expect(mimeRes.status).toBe(400);
      expect(mimeRes.body.error.code).toBe("DISALLOWED_MIME_TYPE");

      const okDoc = await request(app)
        .post("/api/v1/integrations/documents")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          filename: "po-841.pdf",
          mimeType: "application/pdf",
          sizeBytes: 4096,
          entityType: "purchase_order",
          entityRef: "PO-2026-0841",
        });
      expect(okDoc.status).toBe(201);
      expect(okDoc.body.data.storageKey).toContain("purchase_order/PO-2026-0841/");
    });

    it("verifies HMAC-SHA256 vendor webhook signature and deduplicates replayed events", async () => {
      const payload = {
        eventId: "evt-1001",
        idempotencyKey: "wh-idem-1001",
        eventType: "po.acknowledged",
        poNumber: "PO-2026-0841",
        vendorCode: "VND-1001",
      };
      const validSig = signWebhookPayload(payload);

      const badSigRes = await request(app)
        .post("/api/v1/integrations/webhooks/vendor")
        .set("x-webhook-signature", "invalid-hmac-signature")
        .send(payload);
      expect(badSigRes.status).toBe(401);
      expect(badSigRes.body.error.code).toBe("INVALID_WEBHOOK_SIGNATURE");

      const firstRes = await request(app)
        .post("/api/v1/integrations/webhooks/vendor")
        .set("x-webhook-signature", validSig)
        .send(payload);
      expect(firstRes.status).toBe(202);
      expect(firstRes.body.deduplicated).toBe(false);

      const replayRes = await request(app)
        .post("/api/v1/integrations/webhooks/vendor")
        .set("x-webhook-signature", validSig)
        .send(payload);
      expect(replayRes.status).toBe(200);
      expect(replayRes.body.deduplicated).toBe(true);
    });

    it("rejects malformed accounting imports cleanly and returns deterministic exports", async () => {
      const badCsv = await request(app)
        .post("/api/v1/integrations/accounting/import")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          format: "csv",
          payload: "entryNumber,memo\nJE-1,missing_columns",
        });
      expect(badCsv.status).toBe(400);
      expect(badCsv.body.error.code).toBe("MALFORMED_IMPORT_ROW");

      const exp1 = await request(app)
        .post("/api/v1/integrations/accounting/export")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ target: "chart_of_accounts", format: "csv" });
      const exp2 = await request(app)
        .post("/api/v1/integrations/accounting/export")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ target: "chart_of_accounts", format: "csv" });

      expect(exp1.status).toBe(200);
      expect(exp1.body.data.content).toBe(exp2.body.data.content);
      expect(exp1.body.data.content).toContain("code,name,type,balance");
    });
  });

  describe("MCP-Compatible Tool Adapter", () => {
    it("lists MCP tools with read/write modes and JSON schemas", async () => {
      const res = await request(app)
        .get("/api/v1/mcp/tools")
        .set("Authorization", `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      const names = res.body.data.map((t: { name: string }) => t.name);
      expect(names).toContain("erp_get_vendor");
      expect(names).toContain("erp_get_po_status");
      expect(names).toContain("erp_check_stock");
      expect(names).toContain("erp_send_vendor_email");
      expect(names).toContain("erp_export_journals");
    });

    it("executes allowed read tool and blocks unknown/disallowed tools", async () => {
      const okRead = await request(app)
        .post("/api/v1/mcp/execute")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          toolName: "erp_get_po_status",
          arguments: { poNumber: "PO-2026-0841" },
        });

      expect(okRead.status).toBe(200);
      expect(okRead.body.result.poNumber).toBe("PO-2026-0841");

      const unknownTool = await request(app)
        .post("/api/v1/mcp/execute")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          toolName: "shell_exec",
          arguments: { cmd: "rm -rf /" },
        });

      expect(unknownTool.status).toBe(403);
      expect(unknownTool.body.error.code).toBe("MCP_TOOL_NOT_ALLOWLISTED");
    });

    it("requires approvalToken and idempotencyKey for write tools and supports idempotent replay", async () => {
      // Missing approvalToken -> 428
      const noApproval = await request(app)
        .post("/api/v1/mcp/execute")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          toolName: "erp_send_vendor_email",
          arguments: {
            to: "billing@apexprecision.com",
            subject: "PO Update",
            body: "Approved",
          },
          idempotencyKey: "mcp-email-1",
        });
      expect(noApproval.status).toBe(428);
      expect(noApproval.body.error.code).toBe("APPROVAL_TOKEN_REQUIRED");

      // Missing idempotencyKey -> 400
      const noIdem = await request(app)
        .post("/api/v1/mcp/execute")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          toolName: "erp_send_vendor_email",
          arguments: {
            to: "billing@apexprecision.com",
            subject: "PO Update",
            body: "Approved",
          },
          approvalToken: "apr-token-9988",
        });
      expect(noIdem.status).toBe(400);
      expect(noIdem.body.error.code).toBe("IDEMPOTENCY_KEY_REQUIRED");

      // Valid write execution
      const exec1 = await request(app)
        .post("/api/v1/mcp/execute")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          toolName: "erp_send_vendor_email",
          arguments: {
            to: "billing@apexprecision.com",
            subject: "PO Update",
            body: "Approved",
          },
          approvalToken: "apr-token-9988",
          idempotencyKey: "mcp-email-1",
        });
      expect(exec1.status).toBe(200);
      expect(exec1.body.deduplicated).toBe(false);
      expect(exec1.body.result.compensatingNote).toBeTruthy();

      // Replay returns deduplicated result
      const exec2 = await request(app)
        .post("/api/v1/mcp/execute")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          toolName: "erp_send_vendor_email",
          arguments: {
            to: "billing@apexprecision.com",
            subject: "PO Update",
            body: "Approved",
          },
          approvalToken: "apr-token-9988",
          idempotencyKey: "mcp-email-1",
        });
      expect(exec2.status).toBe(200);
      expect(exec2.body.deduplicated).toBe(true);

      // Audit trail recorded execution
      const audits = securityAuditService.listAll();
      expect(
        audits.some((a) => a.resource === "mcp:erp_send_vendor_email" && a.outcome === "EXECUTED")
      ).toBe(true);
    });
  });
});
