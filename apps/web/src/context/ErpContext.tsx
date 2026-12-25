"use client";

import React, { createContext, useContext, useState, useCallback, useMemo } from "react";
import {
  ErpRole,
  ErpModule,
  ErpAction,
  canAccessModule,
  canPerformAction,
  ROLE_DEFINITIONS,
} from "@/lib/rbac";
import {
  ORG_CONTEXTS,
  OrgContextOption,
  Vendor,
  INITIAL_VENDORS,
  PurchaseOrder,
  INITIAL_PURCHASE_ORDERS,
  GoodsReceipt,
  INITIAL_GOODS_RECEIPTS,
  Warehouse,
  INITIAL_WAREHOUSES,
  StockMovement,
  INITIAL_STOCK_MOVEMENTS,
  SalesOrder,
  INITIAL_SALES_ORDERS,
  SalesInvoice,
  INITIAL_INVOICES,
  PaymentRecord,
  INITIAL_PAYMENTS,
  JournalEntry,
  INITIAL_JOURNAL_ENTRIES,
  FinancialPeriod,
  INITIAL_PERIODS,
  ApprovalItem,
  INITIAL_APPROVALS,
  AuditEvent,
  INITIAL_AUDIT_EVENTS,
} from "@/lib/mock-data";

export interface NotificationItem {
  id: string;
  title: string;
  time: string;
  unread: boolean;
}

interface ErpContextValue {
  role: ErpRole;
  setRole: (role: ErpRole) => void;
  orgContext: OrgContextOption;
  setOrgContext: (org: OrgContextOption) => void;
  canAccess: (mod: ErpModule) => boolean;
  canAct: (action: ErpAction) => boolean;
  copilotOpen: boolean;
  setCopilotOpen: (open: boolean) => void;
  aiEnabled: boolean;
  setAiEnabled: (enabled: boolean) => void;
  aiSimulateError: boolean;
  setAiSimulateError: (err: boolean) => void;
  globalSearchOpen: boolean;
  setGlobalSearchOpen: (open: boolean) => void;
  // Live ERP state
  vendors: Vendor[];
  addVendor: (vendor: Omit<Vendor, "id" | "code" | "spendYtd" | "rating">) => void;
  purchaseOrders: PurchaseOrder[];
  addPurchaseOrder: (po: Omit<PurchaseOrder, "id" | "poNumber" | "requestedBy">) => void;
  goodsReceipts: GoodsReceipt[];
  warehouses: Warehouse[];
  stockMovements: StockMovement[];
  salesOrders: SalesOrder[];
  invoices: SalesInvoice[];
  payments: PaymentRecord[];
  recordPayment: (invoiceId: string, amount: number, method: PaymentRecord["method"]) => void;
  journalEntries: JournalEntry[];
  postJournalEntry: (entryId: string) => void;
  periods: FinancialPeriod[];
  cyclePeriodStatus: (periodId: string) => void;
  approvals: ApprovalItem[];
  resolveApproval: (approvalId: string, decision: "Approved" | "Cancelled") => void;
  auditEvents: AuditEvent[];
  notifications: NotificationItem[];
  markAllNotificationsRead: () => void;
}

const ErpContext = createContext<ErpContextValue | null>(null);

export function ErpProvider({
  children,
  initialRole = "ERP Administrator",
}: {
  children: React.ReactNode;
  initialRole?: ErpRole;
}) {
  const [role, setRole] = useState<ErpRole>(initialRole);
  const [orgContext, setOrgContext] = useState<OrgContextOption>(ORG_CONTEXTS[0]);
  const [copilotOpen, setCopilotOpen] = useState(false);
  const [aiEnabled, setAiEnabled] = useState(
    process.env.NEXT_PUBLIC_AI_ENABLED !== "false"
  );
  const [aiSimulateError, setAiSimulateError] = useState(false);
  const [globalSearchOpen, setGlobalSearchOpen] = useState(false);

  const [vendors, setVendors] = useState<Vendor[]>(INITIAL_VENDORS);
  const [purchaseOrders, setPurchaseOrders] = useState<PurchaseOrder[]>(
    INITIAL_PURCHASE_ORDERS
  );
  const [goodsReceipts] = useState<GoodsReceipt[]>(INITIAL_GOODS_RECEIPTS);
  const [warehouses] = useState<Warehouse[]>(INITIAL_WAREHOUSES);
  const [stockMovements] = useState<StockMovement[]>(INITIAL_STOCK_MOVEMENTS);
  const [salesOrders] = useState<SalesOrder[]>(INITIAL_SALES_ORDERS);
  const [invoices, setInvoices] = useState<SalesInvoice[]>(INITIAL_INVOICES);
  const [payments, setPayments] = useState<PaymentRecord[]>(INITIAL_PAYMENTS);
  const [journalEntries, setJournalEntries] = useState<JournalEntry[]>(
    INITIAL_JOURNAL_ENTRIES
  );
  const [periods, setPeriods] = useState<FinancialPeriod[]>(INITIAL_PERIODS);
  const [approvals, setApprovals] = useState<ApprovalItem[]>(INITIAL_APPROVALS);
  const [auditEvents, setAuditEvents] = useState<AuditEvent[]>(INITIAL_AUDIT_EVENTS);
  const [notifications, setNotifications] = useState<NotificationItem[]>([
    { id: "n-1", title: "PO-2026-0841 awaiting approval ($29,800)", time: "12m ago", unread: true },
    { id: "n-2", title: "WH-FRA-02 utilization reached 91%", time: "1h ago", unread: true },
    { id: "n-3", title: "JE-2026-3045 posted to General Ledger", time: "3h ago", unread: false },
  ]);

  const appendAudit = useCallback(
    (module: string, action: string, entityRef: string, details: string) => {
      const def = ROLE_DEFINITIONS[role];
      const event: AuditEvent = {
        id: `aud-${Date.now()}`,
        timestamp: new Date().toISOString().replace("T", " ").slice(0, 19) + " UTC",
        actor: def.userName,
        role,
        module,
        action,
        entityRef,
        details,
      };
      setAuditEvents((prev) => [event, ...prev]);
    },
    [role]
  );

  const canAccess = useCallback(
    (mod: ErpModule) => canAccessModule(role, mod),
    [role]
  );

  const canAct = useCallback(
    (action: ErpAction) => canPerformAction(role, action),
    [role]
  );

  const addVendor = useCallback(
    (input: Omit<Vendor, "id" | "code" | "spendYtd" | "rating">) => {
      const nextCode = `VND-${1001 + vendors.length}`;
      const newVendor: Vendor = {
        ...input,
        id: `v-${Date.now()}`,
        code: nextCode,
        spendYtd: 0,
        rating: 4.5,
      };
      setVendors((prev) => [newVendor, ...prev]);
      appendAudit("Procurement", "Created Vendor", nextCode, `${input.name} (${input.paymentTerms})`);
    },
    [vendors.length, appendAudit]
  );

  const addPurchaseOrder = useCallback(
    (input: Omit<PurchaseOrder, "id" | "poNumber" | "requestedBy">) => {
      const nextNum = `PO-2026-0${842 + purchaseOrders.length}`;
      const def = ROLE_DEFINITIONS[role];
      const newPo: PurchaseOrder = {
        ...input,
        id: `po-${Date.now()}`,
        poNumber: nextNum,
        requestedBy: def.userName,
      };
      setPurchaseOrders((prev) => [newPo, ...prev]);
      if (input.status === "Pending Approval") {
        setApprovals((prev) => [
          {
            id: `apr-${Date.now()}`,
            reference: nextNum,
            type: "Purchase Order",
            requester: def.userName,
            department: "Procurement",
            amount: input.totalAmount,
            submittedDate: input.orderDate,
            status: "Pending Approval",
            summary: `${input.vendorName} — ${input.lines.length} line item(s)`,
          },
          ...prev,
        ]);
      }
      appendAudit("Procurement", "Created Purchase Order", nextNum, `${input.vendorName} ($${input.totalAmount.toLocaleString()})`);
    },
    [purchaseOrders.length, role, appendAudit]
  );

  const recordPayment = useCallback(
    (invoiceId: string, amount: number, method: PaymentRecord["method"]) => {
      const targetInv = invoices.find((inv) => inv.id === invoiceId);
      if (!targetInv) return;

      const payRef = `PAY-2026-${9922 + payments.length}`;
      const newPayment: PaymentRecord = {
        id: `pay-${Date.now()}`,
        paymentRef: payRef,
        invoiceNumber: targetInv.invoiceNumber,
        customer: targetInv.customer,
        date: new Date().toISOString().slice(0, 10),
        method,
        amount,
        status: "Paid",
      };
      setPayments((prev) => [newPayment, ...prev]);
      setInvoices((prev) =>
        prev.map((inv) => {
          if (inv.id !== invoiceId) return inv;
          const nextPaid = Math.min(inv.amount, inv.paidAmount + amount);
          return {
            ...inv,
            paidAmount: nextPaid,
            status: nextPaid >= inv.amount ? "Paid" : "Posted",
          };
        })
      );
      appendAudit("Sales", "Recorded Payment", payRef, `${targetInv.invoiceNumber} — $${amount.toLocaleString()} via ${method}`);
    },
    [invoices, payments.length, appendAudit]
  );

  const postJournalEntry = useCallback(
    (entryId: string) => {
      setJournalEntries((prev) =>
        prev.map((je) => (je.id === entryId ? { ...je, status: "Posted" } : je))
      );
      const target = journalEntries.find((je) => je.id === entryId);
      if (target) {
        appendAudit("Finance", "Posted Journal Entry", target.entryNumber, target.memo);
      }
    },
    [journalEntries, appendAudit]
  );

  const cyclePeriodStatus = useCallback(
    (periodId: string) => {
      const def = ROLE_DEFINITIONS[role];
      setPeriods((prev) =>
        prev.map((p) => {
          if (p.id !== periodId) return p;
          const nextStatus =
            p.status === "Open"
              ? "Soft-Closed"
              : p.status === "Soft-Closed"
              ? "Locked"
              : "Open";
          appendAudit("Finance", "Changed Period Status", p.name, `${p.status} -> ${nextStatus}`);
          return { ...p, status: nextStatus, closedBy: def.userName };
        })
      );
    },
    [role, appendAudit]
  );

  const resolveApproval = useCallback(
    (approvalId: string, decision: "Approved" | "Cancelled") => {
      const target = approvals.find((a) => a.id === approvalId);
      setApprovals((prev) =>
        prev.map((a) => (a.id === approvalId ? { ...a, status: decision } : a))
      );
      if (target) {
        setPurchaseOrders((prev) =>
          prev.map((po) =>
            po.poNumber === target.reference ? { ...po, status: decision } : po
          )
        );
        appendAudit("Governance", `${decision} Request`, target.reference, target.summary);
      }
    },
    [approvals, appendAudit]
  );

  const markAllNotificationsRead = useCallback(() => {
    setNotifications((prev) => prev.map((n) => ({ ...n, unread: false })));
  }, []);

  const value = useMemo<ErpContextValue>(
    () => ({
      role,
      setRole,
      orgContext,
      setOrgContext,
      canAccess,
      canAct,
      copilotOpen,
      setCopilotOpen,
      aiEnabled,
      setAiEnabled,
      aiSimulateError,
      setAiSimulateError,
      globalSearchOpen,
      setGlobalSearchOpen,
      vendors,
      addVendor,
      purchaseOrders,
      addPurchaseOrder,
      goodsReceipts,
      warehouses,
      stockMovements,
      salesOrders,
      invoices,
      payments,
      recordPayment,
      journalEntries,
      postJournalEntry,
      periods,
      cyclePeriodStatus,
      approvals,
      resolveApproval,
      auditEvents,
      notifications,
      markAllNotificationsRead,
    }),
    [
      role,
      orgContext,
      canAccess,
      canAct,
      copilotOpen,
      aiEnabled,
      aiSimulateError,
      globalSearchOpen,
      vendors,
      addVendor,
      purchaseOrders,
      addPurchaseOrder,
      goodsReceipts,
      warehouses,
      stockMovements,
      salesOrders,
      invoices,
      payments,
      recordPayment,
      journalEntries,
      postJournalEntry,
      periods,
      cyclePeriodStatus,
      approvals,
      resolveApproval,
      auditEvents,
      notifications,
      markAllNotificationsRead,
    ]
  );

  return <ErpContext.Provider value={value}>{children}</ErpContext.Provider>;
}

export function useErp() {
  const ctx = useContext(ErpContext);
  if (!ctx) {
    throw new Error("useErp must be used within an ErpProvider");
  }
  return ctx;
}
