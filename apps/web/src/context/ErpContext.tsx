"use client";

import React, {
  createContext,
  useContext,
  useState,
  useCallback,
  useMemo,
  useEffect,
} from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import {
  API_BASE_URL,
  apiRequest,
  isLiveApiToken,
} from "@/lib/api-client";
import {
  ErpRole,
  ErpModule,
  ErpAction,
  canAccessModule,
  canPerformAction,
  ROLE_DEFINITIONS,
  ApiSignupRole,
  mapApiRoleToErpRole,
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

export interface AuthenticatedUser {
  id: string;
  fullName: string;
  email: string;
  role: string;
}

const TOKEN_STORAGE_KEY = "enterprisex_access_token";
const USER_STORAGE_KEY = "enterprisex_user";

interface ErpContextValue {
  role: ErpRole;
  setRole: (role: ErpRole) => void;
  authenticatedUser: AuthenticatedUser | null;
  accessToken: string | null;
  isAuthenticated: boolean;
  authReady: boolean;
  loginWithCredentials: (email: string, password: string) => Promise<void>;
  signupAccount: (
    fullName: string,
    email: string,
    password: string,
    role: ApiSignupRole
  ) => Promise<void>;
  logout: () => Promise<void>;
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
  initialAuthenticated = false,
}: {
  children: React.ReactNode;
  initialRole?: ErpRole;
  initialAuthenticated?: boolean;
}) {
  const router = useRouter();
  const queryClient = useQueryClient();

  const [role, setRole] = useState<ErpRole>(initialRole);
  const [authenticatedUser, setAuthenticatedUser] =
    useState<AuthenticatedUser | null>(
      initialAuthenticated
        ? {
            id: "demo-user",
            fullName: ROLE_DEFINITIONS[initialRole].userName,
            email: ROLE_DEFINITIONS[initialRole].userEmail,
            role: initialRole,
          }
        : null
    );
  const [accessToken, setAccessToken] = useState<string | null>(
    initialAuthenticated ? "test-session-token" : null
  );
  const [authReady, setAuthReady] = useState<boolean>(initialAuthenticated);

  useEffect(() => {
    if (initialAuthenticated) {
      setAuthReady(true);
      return;
    }
    try {
      const savedToken = window.localStorage.getItem(TOKEN_STORAGE_KEY);
      const savedUserRaw = window.localStorage.getItem(USER_STORAGE_KEY);
      if (savedToken && savedUserRaw) {
        const parsedUser = JSON.parse(savedUserRaw) as AuthenticatedUser;
        setAccessToken(savedToken);
        setAuthenticatedUser(parsedUser);
        setRole(mapApiRoleToErpRole(parsedUser.role));

        // Refresh user profile from backend /auth/me if available
        fetch(`${API_BASE_URL}/auth/me`, {
          credentials: "include",
          headers: { Authorization: `Bearer ${savedToken}` },
        })
          .then((r) => (r.ok ? r.json() : null))
          .then((json) => {
            if (json?.success && json?.data?.user) {
              const fresh = json.data.user as AuthenticatedUser;
              setAuthenticatedUser(fresh);
              setRole(mapApiRoleToErpRole(fresh.role));
              window.localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(fresh));
            }
          })
          .catch(() => {
            // Keep cached profile if API is offline
          });
      }
    } catch {
      window.localStorage?.removeItem?.(TOKEN_STORAGE_KEY);
      window.localStorage?.removeItem?.(USER_STORAGE_KEY);
    } finally {
      setAuthReady(true);
    }
  }, [initialAuthenticated]);

  const loginWithCredentials = useCallback(
    async (email: string, password: string) => {
      const res = await fetch(`${API_BASE_URL}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ email, password }),
      });

      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.success) {
        const message =
          json?.error?.message ?? "Invalid email or password.";
        throw new Error(message);
      }

      const { accessToken: token, user } = json.data as {
        accessToken: string;
        user: AuthenticatedUser;
      };

      window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
      window.localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));

      setAccessToken(token);
      setAuthenticatedUser(user);
      setRole(mapApiRoleToErpRole(user.role));
      queryClient.clear();
    },
    [queryClient]
  );

  const signupAccount = useCallback(
    async (
      fullName: string,
      email: string,
      password: string,
      selectedRole: ApiSignupRole
    ) => {
      const res = await fetch(`${API_BASE_URL}/auth/signup`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ fullName, email, password, role: selectedRole }),
      });

      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.success) {
        const message =
          json?.error?.message ?? "Unable to create account.";
        throw new Error(message);
      }
    },
    []
  );

  const logout = useCallback(async () => {
    try {
      await fetch(`${API_BASE_URL}/auth/logout`, {
        method: "POST",
        credentials: "include",
        headers: accessToken
          ? { Authorization: `Bearer ${accessToken}` }
          : undefined,
      });
    } catch {
      // Proceed with local session teardown even if API is unreachable
    }

    if (typeof window !== "undefined") {
      window.localStorage.removeItem(TOKEN_STORAGE_KEY);
      window.localStorage.removeItem(USER_STORAGE_KEY);
      window.sessionStorage.clear();
      document.cookie =
        "enterprisex_token=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Lax";
      document.cookie =
        "enterprisex_refresh=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Lax";
    }

    queryClient.clear();
    setAccessToken(null);
    setAuthenticatedUser(null);
    setRole("ERP Administrator");
    router.replace("/");
  }, [accessToken, queryClient, router]);

  const [orgContext, setOrgContext] = useState<OrgContextOption>(ORG_CONTEXTS[0]);
  const [copilotOpen, setCopilotOpen] = useState(false);
  const [aiEnabled, setAiEnabled] = useState(
    process.env.NEXT_PUBLIC_AI_ENABLED !== "false"
  );
  const [aiSimulateError, setAiSimulateError] = useState(false);
  const [globalSearchOpen, setGlobalSearchOpen] = useState(false);

  const [vendors, setVendors] = useState<Vendor[]>(
    initialAuthenticated ? INITIAL_VENDORS : []
  );
  const [purchaseOrders, setPurchaseOrders] = useState<PurchaseOrder[]>(
    initialAuthenticated ? INITIAL_PURCHASE_ORDERS : []
  );
  const [goodsReceipts, setGoodsReceipts] = useState<GoodsReceipt[]>(
    initialAuthenticated ? INITIAL_GOODS_RECEIPTS : []
  );
  const [warehouses, setWarehouses] = useState<Warehouse[]>(
    initialAuthenticated ? INITIAL_WAREHOUSES : []
  );
  const [stockMovements, setStockMovements] = useState<StockMovement[]>(
    initialAuthenticated ? INITIAL_STOCK_MOVEMENTS : []
  );
  const [salesOrders, setSalesOrders] = useState<SalesOrder[]>(
    initialAuthenticated ? INITIAL_SALES_ORDERS : []
  );
  const [invoices, setInvoices] = useState<SalesInvoice[]>(
    initialAuthenticated ? INITIAL_INVOICES : []
  );
  const [payments, setPayments] = useState<PaymentRecord[]>(
    initialAuthenticated ? INITIAL_PAYMENTS : []
  );
  const [journalEntries, setJournalEntries] = useState<JournalEntry[]>(
    initialAuthenticated ? INITIAL_JOURNAL_ENTRIES : []
  );
  const [periods, setPeriods] = useState<FinancialPeriod[]>(
    initialAuthenticated ? INITIAL_PERIODS : []
  );
  const [approvals, setApprovals] = useState<ApprovalItem[]>(
    initialAuthenticated ? INITIAL_APPROVALS : []
  );
  const [auditEvents, setAuditEvents] = useState<AuditEvent[]>(
    initialAuthenticated ? INITIAL_AUDIT_EVENTS : []
  );

  // Hydrate domain modules from live Express API when authenticated with a real JWT
  useEffect(() => {
    if (!isLiveApiToken(accessToken)) return;
    let cancelled = false;

    const hydrate = async () => {
      const results = await Promise.allSettled([
        apiRequest<Vendor[]>("/procurement/vendors?limit=100", accessToken),
        apiRequest<PurchaseOrder[]>("/procurement/purchase-orders?limit=100", accessToken),
        apiRequest<GoodsReceipt[]>("/procurement/goods-receipts?limit=100", accessToken),
        apiRequest<Warehouse[]>("/inventory/warehouses?limit=100", accessToken),
        apiRequest<StockMovement[]>("/inventory/stock-movements?limit=100", accessToken),
        apiRequest<SalesOrder[]>("/sales/orders?limit=100", accessToken),
        apiRequest<SalesInvoice[]>("/invoicing/invoices?limit=100", accessToken),
        apiRequest<PaymentRecord[]>("/invoicing/payments?limit=100", accessToken),
        apiRequest<JournalEntry[]>("/finance/journal-entries?limit=100", accessToken),
        apiRequest<FinancialPeriod[]>("/finance/periods", accessToken),
        apiRequest<ApprovalItem[]>("/approvals?limit=100", accessToken),
      ]);

      if (cancelled) return;
      const [v, po, grn, wh, sm, so, inv, pay, je, per, apr] = results;
      if (v.status === "fulfilled" && Array.isArray(v.value)) setVendors(v.value);
      if (po.status === "fulfilled" && Array.isArray(po.value)) setPurchaseOrders(po.value);
      if (grn.status === "fulfilled" && Array.isArray(grn.value)) setGoodsReceipts(grn.value);
      if (wh.status === "fulfilled" && Array.isArray(wh.value)) setWarehouses(wh.value);
      if (sm.status === "fulfilled" && Array.isArray(sm.value)) setStockMovements(sm.value);
      if (so.status === "fulfilled" && Array.isArray(so.value)) setSalesOrders(so.value);
      if (inv.status === "fulfilled" && Array.isArray(inv.value)) setInvoices(inv.value);
      if (pay.status === "fulfilled" && Array.isArray(pay.value)) setPayments(pay.value);
      if (je.status === "fulfilled" && Array.isArray(je.value)) setJournalEntries(je.value);
      if (per.status === "fulfilled" && Array.isArray(per.value)) setPeriods(per.value);
      if (apr.status === "fulfilled" && Array.isArray(apr.value)) setApprovals(apr.value);
    };

    void hydrate();
    return () => {
      cancelled = true;
    };
  }, [accessToken]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([
    { id: "n-1", title: "PO-2026-0841 awaiting approval ($29,800)", time: "12m ago", unread: true },
    { id: "n-2", title: "WH-FRA-02 utilization reached 91%", time: "1h ago", unread: true },
    { id: "n-3", title: "JE-2026-3045 posted to General Ledger", time: "3h ago", unread: false },
  ]);

  const appendAudit = useCallback(
    (module: string, action: string, entityRef: string, details: string) => {
      const actorName =
        authenticatedUser?.fullName ?? ROLE_DEFINITIONS[role].userName;
      const event: AuditEvent = {
        id: `aud-${Date.now()}`,
        timestamp: new Date().toISOString().replace("T", " ").slice(0, 19) + " UTC",
        actor: actorName,
        role,
        module,
        action,
        entityRef,
        details,
      };
      setAuditEvents((prev) => [event, ...prev]);
    },
    [authenticatedUser, role]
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
      const optimistic: Vendor = {
        ...input,
        id: `v-${Date.now()}`,
        code: nextCode,
        spendYtd: 0,
        rating: 4.5,
      };
      setVendors((prev) => [optimistic, ...prev]);
      appendAudit("Procurement", "Created Vendor", nextCode, `${input.name} (${input.paymentTerms})`);

      if (isLiveApiToken(accessToken)) {
        void apiRequest<Vendor>("/procurement/vendors", accessToken, {
          method: "POST",
          body: JSON.stringify(input),
        })
          .then((created) => {
            setVendors((prev) =>
              prev.map((v) => (v.id === optimistic.id ? created : v))
            );
          })
          .catch(() => {
            // Retain optimistic state if API is offline
          });
      }
    },
    [vendors.length, accessToken, appendAudit]
  );

  const addPurchaseOrder = useCallback(
    (input: Omit<PurchaseOrder, "id" | "poNumber" | "requestedBy">) => {
      const nextNum = `PO-2026-0${842 + purchaseOrders.length}`;
      const requester =
        authenticatedUser?.fullName ?? ROLE_DEFINITIONS[role].userName;
      const newPo: PurchaseOrder = {
        ...input,
        id: `po-${Date.now()}`,
        poNumber: nextNum,
        requestedBy: requester,
      };
      setPurchaseOrders((prev) => [newPo, ...prev]);
      if (input.status === "Pending Approval") {
        setApprovals((prev) => [
          {
            id: `apr-${Date.now()}`,
            reference: nextNum,
            type: "Purchase Order",
            requester,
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

      if (isLiveApiToken(accessToken)) {
        void apiRequest<PurchaseOrder>("/procurement/purchase-orders", accessToken, {
          method: "POST",
          body: JSON.stringify({
            vendorId: input.vendorId,
            warehouse: input.warehouse,
            expectedDate: input.expectedDate,
            status: input.status,
            requestedBy: requester,
            lines: input.lines,
          }),
        })
          .then((created) => {
            setPurchaseOrders((prev) =>
              prev.map((p) => (p.id === newPo.id ? created : p))
            );
          })
          .catch(() => {
            // Retain optimistic state if API is offline
          });
      }
    },
    [purchaseOrders.length, authenticatedUser, role, accessToken, appendAudit]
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

      if (isLiveApiToken(accessToken)) {
        void apiRequest<PaymentRecord>("/invoicing/payments", accessToken, {
          method: "POST",
          body: JSON.stringify({
            invoiceId: targetInv.id,
            amount,
            method,
          }),
        })
          .then((created) => {
            setPayments((prev) =>
              prev.map((p) => (p.id === newPayment.id ? created : p))
            );
          })
          .catch(() => {
            // Retain optimistic state if API is offline
          });
      }
    },
    [invoices, payments.length, accessToken, appendAudit]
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
      const actorName =
        authenticatedUser?.fullName ?? ROLE_DEFINITIONS[role].userName;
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
          return { ...p, status: nextStatus, closedBy: actorName };
        })
      );

      if (isLiveApiToken(accessToken)) {
        void apiRequest<FinancialPeriod>(`/finance/periods/${periodId}/lock`, accessToken, {
          method: "PATCH",
        }).catch(() => {
          // Retain optimistic state if API is offline
        });
      }
    },
    [authenticatedUser, role, accessToken, appendAudit]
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

      if (isLiveApiToken(accessToken)) {
        void apiRequest<ApprovalItem>(`/approvals/${approvalId}/decision`, accessToken, {
          method: "POST",
          body: JSON.stringify({ decision }),
        }).catch(() => {
          // Retain optimistic state if API is offline
        });
      }
    },
    [approvals, accessToken, appendAudit]
  );

  const markAllNotificationsRead = useCallback(() => {
    setNotifications((prev) => prev.map((n) => ({ ...n, unread: false })));
  }, []);

  const isAuthenticated = Boolean(authenticatedUser && accessToken);

  const value = useMemo<ErpContextValue>(
    () => ({
      role,
      setRole,
      authenticatedUser,
      accessToken,
      isAuthenticated,
      authReady,
      loginWithCredentials,
      signupAccount,
      logout,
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
      authenticatedUser,
      accessToken,
      isAuthenticated,
      authReady,
      loginWithCredentials,
      signupAccount,
      logout,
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
