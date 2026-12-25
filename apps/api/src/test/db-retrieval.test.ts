import fs from "fs";
import path from "path";
import { describe, it, expect } from "vitest";
import { getMigrationsDir, listMigrationFiles } from "../db/migrate";
import { DbClient } from "../db/client";
import {
  assertBalancedLedgerLines,
  TransactionalInvoiceGuard,
  withTransaction,
} from "../db/transaction";
import { PgVectorRetrievalService } from "../db/retrieval";

function createMockDbClient() {
  const queries: string[] = [];
  const client: DbClient = {
    async query(text: string) {
      queries.push(text);
      return { rows: [], rowCount: 0, command: "", oid: 0, fields: [] } as never;
    },
  };
  return { client, queries };
}

describe("Database Migrations, Transactions & pgvector Retrieval", () => {
  describe("SQL Migrations Static Schema Checks", () => {
    it("orders 001-004 SQL migrations and includes required constraints and indexes", () => {
      const files = listMigrationFiles();
      expect(files).toEqual([
        "001_core_org_and_rbac.sql",
        "002_finance_and_ledger.sql",
        "003_procurement_inventory_sales.sql",
        "004_ai_pgvector_retrieval.sql",
        "005_users_auth_roles.sql",
      ]);

      const dir = getMigrationsDir();
      const sql002 = fs.readFileSync(path.join(dir, files[1]), "utf-8");
      expect(sql002).toContain("idempotency_key");
      expect(sql002).toContain("REFERENCES chart_of_accounts(id)");
      expect(sql002).toContain("CHECK (debit >= 0)");

      const sql003 = fs.readFileSync(path.join(dir, files[2]), "utf-8");
      expect(sql003).toContain("UNIQUE (organization_id, invoice_number)");
      expect(sql003).toContain("UNIQUE (organization_id, idempotency_key)");
      expect(sql003).toContain("REFERENCES warehouses(id)");

      const sql004 = fs.readFileSync(path.join(dir, files[3]), "utf-8");
      expect(sql004).toContain("CREATE EXTENSION IF NOT EXISTS vector");
      expect(sql004).toContain("USING hnsw");
      expect(sql004).toContain("USING gin (allowed_roles)");
      expect(sql004).toContain("deleted_at IS NULL AND revoked_at IS NULL");
    });
  });

  describe("Transaction Boundaries & Double-Entry Invariants", () => {
    it("commits balanced journal entry and rolls back unbalanced entry", async () => {
      const { client, queries } = createMockDbClient();

      // Balanced entry commits
      await withTransaction(client, async () => {
        assertBalancedLedgerLines([
          { accountCode: "1100", debit: 2500, credit: 0 },
          { accountCode: "1200", debit: 0, credit: 2500 },
        ]);
      });
      expect(queries).toEqual(["BEGIN", "COMMIT"]);

      // Unbalanced entry triggers ROLLBACK
      const { client: failClient, queries: failQueries } = createMockDbClient();
      await expect(
        withTransaction(failClient, async () => {
          assertBalancedLedgerLines([
            { accountCode: "1100", debit: 2500, credit: 0 },
            { accountCode: "1200", debit: 0, credit: 1000 },
          ]);
        })
      ).rejects.toMatchObject({
        statusCode: 400,
        code: "UNBALANCED_JOURNAL_ENTRY",
      });
      expect(failQueries).toEqual(["BEGIN", "ROLLBACK"]);
    });

    it("prevents duplicate invoice posting via idempotency key", async () => {
      const { client } = createMockDbClient();
      const guard = new TransactionalInvoiceGuard();

      const invoice = {
        id: "inv-100",
        organizationId: "org-1",
        invoiceNumber: "INV-2026-9001",
        idempotencyKey: "idem-inv-9001",
        totalAmount: 12000,
      };

      const posted = await guard.postInvoice(client, invoice);
      expect(posted.invoiceNumber).toBe("INV-2026-9001");

      await expect(guard.postInvoice(client, invoice)).rejects.toMatchObject({
        statusCode: 409,
        code: "DUPLICATE_INVOICE",
      });
    });
  });

  describe("AI Retrieval Isolation & Re-indexing", () => {
    it("enforces tenant, role, soft-delete, revocation isolation and re-indexes on content_hash change", async () => {
      const retrieval = new PgVectorRetrievalService();

      await retrieval.upsertDocument({
        tenantId: "tenant-alpha",
        sourceType: "purchase_order",
        sourceId: "po-841",
        sourceRef: "PO-2026-0841",
        title: "Apex Precision Components PO",
        content: "Purchase order PO-2026-0841 for CNC Machined Aluminum Chassis totaling $29,800.",
        allowedRoles: ["Finance Officer", "ERP Administrator"],
      });

      await retrieval.upsertDocument({
        tenantId: "tenant-beta",
        sourceType: "purchase_order",
        sourceId: "po-999",
        sourceRef: "PO-2026-0999",
        title: "Beta Secret PO",
        content: "Confidential Beta tenant purchase order PO-2026-0999 for CNC Aluminum Chassis.",
        allowedRoles: ["Finance Officer", "ERP Administrator"],
      });

      // 1. Authorized tenant & role receives only tenant-alpha chunk
      const authResults = await retrieval.search({
        tenantId: "tenant-alpha",
        role: "Finance Officer",
        query: "CNC Machined Aluminum Chassis PO",
      });
      expect(authResults.length).toBe(1);
      expect(authResults[0].chunk.sourceRef).toBe("PO-2026-0841");

      // 2. Unauthorized role is excluded
      const unauthorizedRoleResults = await retrieval.search({
        tenantId: "tenant-alpha",
        role: "Sales User",
        query: "CNC Machined Aluminum Chassis PO",
      });
      expect(unauthorizedRoleResults.length).toBe(0);

      // 3. Re-indexing updates chunks when content_hash changes
      const sameRes = await retrieval.upsertDocument({
        tenantId: "tenant-alpha",
        sourceType: "purchase_order",
        sourceId: "po-841",
        sourceRef: "PO-2026-0841",
        title: "Apex Precision Components PO",
        content: "Purchase order PO-2026-0841 for CNC Machined Aluminum Chassis totaling $29,800.",
        allowedRoles: ["Finance Officer", "ERP Administrator"],
      });
      expect(sameRes.reindexed).toBe(false);

      const updatedRes = await retrieval.upsertDocument({
        tenantId: "tenant-alpha",
        sourceType: "purchase_order",
        sourceId: "po-841",
        sourceRef: "PO-2026-0841",
        title: "Apex Precision Components PO",
        content: "Updated PO-2026-0841 approved for $31,200 with expedited freight.",
        allowedRoles: ["Finance Officer", "ERP Administrator"],
      });
      expect(updatedRes.reindexed).toBe(true);

      const updatedSearch = await retrieval.search({
        tenantId: "tenant-alpha",
        role: "Finance Officer",
        query: "expedited freight",
      });
      expect(updatedSearch[0].chunk.content).toContain("$31,200");

      // 4. Soft-delete excludes chunks immediately
      retrieval.softDeleteDocument("tenant-alpha", "purchase_order", "po-841");
      const afterDelete = await retrieval.search({
        tenantId: "tenant-alpha",
        role: "Finance Officer",
        query: "expedited freight",
      });
      expect(afterDelete.length).toBe(0);

      // 5. Revocation excludes chunks immediately
      await retrieval.upsertDocument({
        tenantId: "tenant-alpha",
        sourceType: "invoice",
        sourceId: "inv-5082",
        sourceRef: "INV-2026-5082",
        title: "BioMed Dynamics Invoice",
        content: "Invoice INV-2026-5082 partial settlement $15,000.",
        allowedRoles: ["Finance Officer"],
      });
      retrieval.revokeDocument("tenant-alpha", "invoice", "inv-5082");
      const afterRevoke = await retrieval.search({
        tenantId: "tenant-alpha",
        role: "Finance Officer",
        query: "BioMed Dynamics Invoice",
      });
      expect(afterRevoke.length).toBe(0);
    });
  });
});
