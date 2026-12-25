export type P2pWorkflowState =
  | "DRAFT"
  | "PENDING_APPROVAL"
  | "APPROVED"
  | "GOODS_RECEIVED"
  | "INVOICE_MATCHED"
  | "STOCK_POSTED"
  | "JOURNAL_POSTED"
  | "COMPLETED"
  | "COMPENSATING"
  | "COMPENSATED"
  | "FAILED"
  | "ESCALATED";

export interface P2pStepRecord {
  step: string;
  status: "completed" | "compensated" | "failed";
  timestamp: string;
  detail: string;
}

export interface P2pWorkflowInstance {
  id: string;
  idempotencyKey: string;
  tenantId: string;
  poNumber: string;
  vendorName: string;
  warehouse: string;
  sku: string;
  qty: number;
  unitPrice: number;
  totalAmount: number;
  invoiceAmount: number;
  state: P2pWorkflowState;
  steps: P2pStepRecord[];
  stockMovementId?: string;
  journalEntryId?: string;
  compensatedActions: string[];
  error?: string;
  createdAt: string;
  updatedAt: string;
}
