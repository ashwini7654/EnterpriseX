import { dbManager, DEFAULT_ORG_ID } from "../../db/client";
import { AppError } from "../../middleware/errorHandler";

export interface ApprovalItem {
  id: string;
  reference: string;
  type: "Purchase Order" | "Vendor Onboarding" | "Journal Entry" | "Stock Adjustment";
  requester: string;
  department: string;
  amount: number;
  submittedDate: string;
  status: "Pending Approval" | "Approved" | "Cancelled";
  summary: string;
}

class ApprovalsRepository {
  private items: ApprovalItem[] = [
    {
      id: "apr-1",
      reference: "PO-2026-0841",
      type: "Purchase Order",
      requester: "Marcus Thorne",
      department: "Hardware Manufacturing",
      amount: 29800,
      submittedDate: "2026-12-18",
      status: "Pending Approval",
      summary: "Apex Precision Components — 120x Aluminum Chassis + 40x Servo Actuators",
    },
    {
      id: "apr-2",
      reference: "VND-1004",
      type: "Vendor Onboarding",
      requester: "Marcus Thorne",
      department: "Supply Chain",
      amount: 0,
      submittedDate: "2026-12-20",
      status: "Pending Approval",
      summary: "Meridian Packaging Systems — Net 15 terms & compliance verification",
    },
  ];

  async listAll(organizationId = DEFAULT_ORG_ID): Promise<ApprovalItem[]> {
    if (!dbManager.isConfigured()) {
      return [...this.items];
    }
    const pool = dbManager.getPool();
    const { rows } = await pool.query<{
      id: string;
      entity_ref: string;
      entity_type: ApprovalItem["type"];
      requester_name: string | null;
      amount: string;
      created_at: Date;
      status: ApprovalItem["status"];
    }>(
      `SELECT a.id::text, a.entity_ref, a.entity_type, u.full_name AS requester_name,
              a.amount::text, a.created_at, a.status
       FROM approvals a
       LEFT JOIN users u ON u.id = a.requester_id
       WHERE a.organization_id = $1
       ORDER BY a.created_at DESC`,
      [organizationId]
    );
    return rows.map((r) => ({
      id: r.id,
      reference: r.entity_ref,
      type: r.entity_type,
      requester: r.requester_name ?? "System",
      department: "Enterprise Operations",
      amount: Number(r.amount),
      submittedDate: new Date(r.created_at).toISOString().slice(0, 10),
      status: r.status,
      summary: `${r.entity_type} ${r.entity_ref} ($${Number(r.amount).toLocaleString()})`,
    }));
  }

  async findById(id: string, organizationId = DEFAULT_ORG_ID): Promise<ApprovalItem | undefined> {
    if (!dbManager.isConfigured()) {
      return this.items.find((i) => i.id === id || i.reference === id);
    }
    const all = await this.listAll(organizationId);
    return all.find((i) => i.id === id || i.reference === id);
  }

  async updateStatus(
    id: string,
    decision: "Approved" | "Cancelled",
    approverId: string,
    limitSnapshot: number | null,
    organizationId = DEFAULT_ORG_ID
  ): Promise<ApprovalItem> {
    if (!dbManager.isConfigured()) {
      const item = this.items.find((i) => i.id === id || i.reference === id);
      if (!item) {
        throw new AppError(404, "APPROVAL_NOT_FOUND", `Approval item ${id} not found`);
      }
      item.status = decision;
      return item;
    }

    const updated = await dbManager.withTransaction(async (tx) => {
      const { rows } = await tx.query<{
        id: string;
        entity_ref: string;
        entity_type: ApprovalItem["type"];
        amount: string;
        status: ApprovalItem["status"];
      }>(
        `SELECT id::text, entity_ref, entity_type, amount::text, status
         FROM approvals
         WHERE organization_id = $1 AND (id::text = $2 OR entity_ref = $2)
         FOR UPDATE`,
        [organizationId, id]
      );
      if (!rows[0]) {
        throw new AppError(404, "APPROVAL_NOT_FOUND", `Approval item ${id} not found`);
      }
      if (rows[0].status !== "Pending Approval") {
        throw new AppError(
          409,
          "APPROVAL_ALREADY_RESOLVED",
          `Approval ${rows[0].entity_ref} is already ${rows[0].status}`
        );
      }

      const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        approverId
      );
      await tx.query(
        `UPDATE approvals
         SET status = $1, approver_id = $2::uuid, approval_limit_snapshot = $3, decided_at = NOW()
         WHERE id = $4::uuid`,
        [decision, isUuid ? approverId : null, limitSnapshot, rows[0].id]
      );

      if (rows[0].entity_type === "Purchase Order") {
        await tx.query(
          `UPDATE purchase_orders SET status = $1 WHERE organization_id = $2 AND po_number = $3`,
          [decision, organizationId, rows[0].entity_ref]
        );
      }

      return rows[0].id;
    });

    const reloaded = await this.findById(updated, organizationId);
    if (!reloaded) {
      throw new AppError(404, "APPROVAL_NOT_FOUND", `Approval item ${id} not found`);
    }
    return reloaded;
  }
}

export const approvalsRepository = new ApprovalsRepository();
