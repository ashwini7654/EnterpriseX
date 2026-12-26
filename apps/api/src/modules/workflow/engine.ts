import { randomUUID } from "crypto";
import { AppError } from "../../middleware/errorHandler";
import { ErpRoleKey, ROLE_POLICIES } from "../auth/rbac";
import { securityAuditService } from "../auth/audit.service";
import { inventoryRepository } from "../inventory/inventory.repository";
import { financeRepository } from "../finance/finance.repository";
import { metricsRegistry } from "../observability/metrics";
import { P2pWorkflowInstance } from "./types";

export interface CreateP2pInput {
  idempotencyKey: string;
  tenantId: string;
  poNumber: string;
  vendorName: string;
  warehouse: string;
  sku: string;
  qty: number;
  unitPrice: number;
  invoiceAmount?: number;
}

export interface AdvanceP2pOptions {
  role: ErpRoleKey;
  simulateJournalFailure?: boolean;
}

export class P2pWorkflowEngine {
  private instances = new Map<string, P2pWorkflowInstance>();
  private idempotencyIndex = new Map<string, string>();

  createWorkflow(input: CreateP2pInput): { instance: P2pWorkflowInstance; deduplicated: boolean } {
    const existingId = this.idempotencyIndex.get(`${input.tenantId}::${input.idempotencyKey}`);
    if (existingId) {
      const existing = this.instances.get(existingId);
      if (existing) {
        return { instance: existing, deduplicated: true };
      }
    }

    const totalAmount = input.qty * input.unitPrice;
    const now = new Date().toISOString();
    const instance: P2pWorkflowInstance = {
      id: `wf-p2p-${randomUUID().slice(0, 8)}`,
      idempotencyKey: input.idempotencyKey,
      tenantId: input.tenantId,
      poNumber: input.poNumber,
      vendorName: input.vendorName,
      warehouse: input.warehouse,
      sku: input.sku,
      qty: input.qty,
      unitPrice: input.unitPrice,
      totalAmount,
      invoiceAmount: input.invoiceAmount ?? totalAmount,
      state: "PENDING_APPROVAL",
      steps: [
        {
          step: "CREATE_DRAFT",
          status: "completed",
          timestamp: now,
          detail: `Created P2P workflow for ${input.poNumber} ($${totalAmount})`,
        },
      ],
      compensatedActions: [],
      createdAt: now,
      updatedAt: now,
    };

    this.instances.set(instance.id, instance);
    this.idempotencyIndex.set(`${input.tenantId}::${input.idempotencyKey}`, instance.id);
    return { instance, deduplicated: false };
  }

  getWorkflow(id: string): P2pWorkflowInstance {
    const found = this.instances.get(id);
    if (!found) {
      throw new AppError(404, "WORKFLOW_NOT_FOUND", `P2P workflow ${id} not found`);
    }
    return found;
  }

  private recordStep(
    wf: P2pWorkflowInstance,
    step: string,
    status: "completed" | "compensated" | "failed",
    detail: string
  ) {
    wf.steps.push({
      step,
      status,
      timestamp: new Date().toISOString(),
      detail,
    });
    wf.updatedAt = new Date().toISOString();
  }

  async compensate(id: string, reason = "Manual or automatic downstream failure"): Promise<P2pWorkflowInstance> {
    const wf = this.getWorkflow(id);
    if (wf.state === "COMPENSATED") {
      return wf;
    }

    wf.state = "COMPENSATING";
    // Reverse in reverse order: journal -> stock
    if (wf.journalEntryId) {
      await financeRepository.createJournalEntry({
        id: `je-rev-${Date.now()}`,
        entryNumber: `JE-REV-${Date.now().toString().slice(-4)}`,
        date: new Date().toISOString().slice(0, 10),
        memo: `Compensating reversal for ${wf.poNumber} (${reason})`,
        sourceModule: "Procurement",
        status: "Posted",
        lines: [
          { accountCode: "2100", accountName: "Accounts Payable", debit: wf.totalAmount, credit: 0 },
          { accountCode: "1300", accountName: "Inventory Valuation", debit: 0, credit: wf.totalAmount },
        ],
      });
      wf.compensatedActions.push(`REVERSED_JOURNAL:${wf.journalEntryId}`);
      this.recordStep(wf, "COMPENSATE_JOURNAL", "compensated", `Reversed journal ${wf.journalEntryId}`);
    }

    if (wf.stockMovementId) {
      await inventoryRepository.addMovement({
        id: `sm-rev-${Date.now()}`,
        date: new Date().toISOString().slice(0, 10),
        sku: wf.sku,
        itemName: `Reversal for ${wf.poNumber}`,
        warehouse: wf.warehouse,
        type: "Adjustment",
        qtyDelta: -wf.qty,
        unitCost: wf.unitPrice,
        valuationImpact: -wf.totalAmount,
        reference: `REV-${wf.poNumber}`,
      });
      wf.compensatedActions.push(`REVERSED_STOCK:${wf.stockMovementId}`);
      this.recordStep(wf, "COMPENSATE_STOCK", "compensated", `Reversed stock movement ${wf.stockMovementId}`);
    }

    wf.state = "COMPENSATED";
    wf.error = reason;
    metricsRegistry.recordP2pWorkflow(wf.state);
    return wf;
  }

  async advance(id: string, opts: AdvanceP2pOptions): Promise<P2pWorkflowInstance> {
    const wf = this.getWorkflow(id);
    if (wf.state === "COMPLETED" || wf.state === "COMPENSATED") {
      return wf;
    }

    // Step 1: Approval
    if (wf.state === "PENDING_APPROVAL") {
      const policy = ROLE_POLICIES[opts.role];
      const limit = policy ? policy.approvalLimit : 0;
      if (limit !== null && wf.totalAmount > limit) {
        wf.state = "ESCALATED";
        securityAuditService.record({
          requestId: wf.id,
          actorId: opts.role,
          actorRole: opts.role,
          tenantId: wf.tenantId,
          eventType: "APPROVAL_DECISION",
          resource: wf.poNumber,
          outcome: "403_LIMIT_EXCEEDED",
          reason: `Amount ${wf.totalAmount} exceeds ${opts.role} limit (${limit})`,
        });
        this.recordStep(
          wf,
          "APPROVAL",
          "failed",
          `Amount ${wf.totalAmount} exceeds ${opts.role} limit (${limit})`
        );
        throw new AppError(
          403,
          "APPROVAL_LIMIT_EXCEEDED",
          `Amount ${wf.totalAmount} exceeds approval limit (${limit}) for ${opts.role}`
        );
      }
      wf.state = "APPROVED";
      this.recordStep(wf, "APPROVAL", "completed", `Approved by ${opts.role}`);
    }

    // Step 2: Goods Receipt
    if (wf.state === "APPROVED") {
      wf.state = "GOODS_RECEIVED";
      this.recordStep(wf, "GOODS_RECEIPT", "completed", `Received ${wf.qty}x ${wf.sku} at ${wf.warehouse}`);
    }

    // Step 3: 3-Way Invoice Match (1% tolerance)
    if (wf.state === "GOODS_RECEIVED") {
      const variance = Math.abs(wf.invoiceAmount - wf.totalAmount);
      const tolerance = wf.totalAmount * 0.01;
      if (variance > tolerance) {
        wf.state = "FAILED";
        this.recordStep(
          wf,
          "THREE_WAY_MATCH",
          "failed",
          `Invoice ${wf.invoiceAmount} exceeds 1% tolerance vs PO ${wf.totalAmount}`
        );
        throw new AppError(
          422,
          "INVOICE_MATCH_VARIANCE",
          "3-way invoice match failed due to price/amount variance"
        );
      }
      wf.state = "INVOICE_MATCHED";
      this.recordStep(wf, "THREE_WAY_MATCH", "completed", "3-way match passed within tolerance");
    }

    // Step 4: Stock Posting
    if (wf.state === "INVOICE_MATCHED") {
      const movement = await inventoryRepository.addMovement({
        id: `sm-wf-${Date.now()}`,
        date: new Date().toISOString().slice(0, 10),
        sku: wf.sku,
        itemName: `${wf.poNumber} Receipt`,
        warehouse: wf.warehouse,
        type: "Receipt",
        qtyDelta: wf.qty,
        unitCost: wf.unitPrice,
        valuationImpact: wf.totalAmount,
        reference: wf.poNumber,
      });
      wf.stockMovementId = movement.id;
      wf.state = "STOCK_POSTED";
      this.recordStep(wf, "STOCK_POSTING", "completed", `Posted stock movement ${movement.id}`);
    }

    // Step 5: Balanced Double-Entry Journal Posting
    if (wf.state === "STOCK_POSTED") {
      if (opts.simulateJournalFailure) {
        this.recordStep(
          wf,
          "JOURNAL_POSTING",
          "failed",
          "Simulated downstream ledger failure; triggering compensation"
        );
        return await this.compensate(wf.id, "Journal posting failure");
      }

      const je = await financeRepository.createJournalEntry({
        id: `je-wf-${Date.now()}`,
        entryNumber: `JE-P2P-${Date.now().toString().slice(-4)}`,
        date: new Date().toISOString().slice(0, 10),
        memo: `P2P accrual for ${wf.poNumber} (${wf.vendorName})`,
        sourceModule: "Procurement",
        status: "Posted",
        lines: [
          { accountCode: "1300", accountName: "Inventory Valuation", debit: wf.totalAmount, credit: 0 },
          { accountCode: "2100", accountName: "Accounts Payable", debit: 0, credit: wf.totalAmount },
        ],
      });
      wf.journalEntryId = je.id;
      wf.state = "JOURNAL_POSTED";
      this.recordStep(wf, "JOURNAL_POSTING", "completed", `Posted balanced journal ${je.entryNumber}`);
    }

    if (wf.state === "JOURNAL_POSTED") {
      wf.state = "COMPLETED";
      this.recordStep(wf, "COMPLETE", "completed", "Purchase-to-Pay workflow completed");
      metricsRegistry.recordP2pWorkflow(wf.state);
    }

    return wf;
  }
}

export const p2pWorkflowEngine = new P2pWorkflowEngine();
