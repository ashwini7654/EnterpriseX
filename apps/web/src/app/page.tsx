"use client";

import React from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  DollarSign,
  ShoppingCart,
  Boxes,
  Clock,
  CheckSquare,
  ArrowUpRight,
  Sparkles,
  TrendingUp,
  Building2,
  FileSpreadsheet,
  GitBranch,
  LogIn,
  UserPlus,
} from "lucide-react";
import { useErp } from "@/context/ErpContext";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { formatCompactCurrency, formatCurrency } from "@/lib/utils";
import { REVENUE_VS_SPEND_SERIES } from "@/lib/mock-data";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000/api/v1";

interface ReportingKpisResponse {
  cashPosition: number;
  openPoTotal: number;
  openPoCount: number;
  inventoryValue: number;
  warehouseCount: number;
  arOutstanding: number;
  apBalance: number;
  pendingApprovals: number;
}

export default function HomePage() {
  const {
    role,
    authenticatedUser,
    accessToken,
    isAuthenticated,
    orgContext,
    purchaseOrders,
    warehouses,
    invoices,
    approvals,
    auditEvents,
    setCopilotOpen,
  } = useErp();

  const { data: liveKpis, isLoading: kpisLoading } = useQuery<ReportingKpisResponse | null>({
    queryKey: ["public-or-scoped-kpis", authenticatedUser?.id, role],
    enabled: Boolean(accessToken && accessToken !== "test-session-token"),
    retry: false,
    queryFn: async () => {
      const res = await fetch(`${API_BASE_URL}/reporting/kpis`, {
        credentials: "include",
        headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : undefined,
      });
      if (!res.ok) return null;
      const json = await res.json();
      return json?.data ?? null;
    },
  });

  const openPoTotal =
    liveKpis?.openPoTotal ??
    purchaseOrders
      .filter((p) => p.status !== "Cancelled" && p.status !== "Paid")
      .reduce((sum, p) => sum + p.totalAmount, 0);

  const inventoryTotal =
    liveKpis?.inventoryValue ??
    warehouses.reduce((sum, w) => sum + w.totalValue, 0);

  const arOutstanding =
    liveKpis?.arOutstanding ??
    invoices.reduce((sum, inv) => sum + (inv.amount - inv.paidAmount), 0);

  const cashPosition = liveKpis?.cashPosition ?? 2840000;
  const pendingApprovals = approvals.filter((a) => a.status === "Pending Approval");
  const maxChartVal = Math.max(
    ...REVENUE_VS_SPEND_SERIES.map((d) => Math.max(d.revenue, d.spend))
  );

  const kpis = [
    {
      label: "Cash Position",
      value: formatCompactCurrency(cashPosition),
      delta: "+6.4% vs last mo",
      icon: DollarSign,
      accent: "bg-indigo-50 text-indigo-600",
    },
    {
      label: "Open Purchase Orders",
      value: formatCompactCurrency(openPoTotal),
      delta: `${liveKpis?.openPoCount ?? purchaseOrders.filter((p) => p.status === "Pending Approval").length} active`,
      icon: ShoppingCart,
      accent: "bg-sky-50 text-sky-600",
    },
    {
      label: "Inventory Valuation",
      value: formatCompactCurrency(inventoryTotal),
      delta: `${liveKpis?.warehouseCount ?? warehouses.length} active hubs`,
      icon: Boxes,
      accent: "bg-emerald-50 text-emerald-600",
    },
    {
      label: "AR / AP Aging",
      value: formatCompactCurrency(arOutstanding),
      delta: `AP: ${formatCompactCurrency(liveKpis?.apBalance ?? 642400)} (Net 30)`,
      icon: Clock,
      accent: "bg-amber-50 text-amber-600",
    },
    {
      label: "Pending Approvals",
      value: String(liveKpis?.pendingApprovals ?? pendingApprovals.length),
      delta: "Action required",
      icon: CheckSquare,
      accent: "bg-rose-50 text-rose-600",
    },
  ];

  const moduleHighlights = [
    {
      title: "Procurement",
      href: "/procurement/purchase-orders",
      icon: Building2,
      description: "Vendor directory, purchase orders, and inbound goods receipts.",
    },
    {
      title: "Inventory",
      href: "/inventory/stock-ledger",
      icon: Boxes,
      description: "Real-time stock ledger movements and warehouse capacity tracking.",
    },
    {
      title: "Sales & Invoicing",
      href: "/sales/invoices",
      icon: TrendingUp,
      description: "Order-to-cash tracking, 3-way matching, and customer settlements.",
    },
    {
      title: "Finance & Ledger",
      href: "/finance/journal-entries",
      icon: FileSpreadsheet,
      description: "Chart of accounts, balanced double-entry journals, and period locks.",
    },
    {
      title: "Approvals & P2P",
      href: "/approvals",
      icon: GitBranch,
      description: "Role-scoped approval limits and automated Purchase-to-Pay workflows.",
    },
  ];

  return (
    <div className="space-y-6">
      {/* Overview Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            {isAuthenticated && authenticatedUser
              ? `Welcome back, ${authenticatedUser.fullName}`
              : "EnterpriseX Overview"}
          </h1>
          <p className="text-xs text-slate-500">
            {orgContext.org} • {orgContext.branch}
            {isAuthenticated && authenticatedUser
              ? ` • Role: ${role}`
              : " • Public Operational Summary"}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!isAuthenticated ? (
            <>
              <Link
                href="/login"
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <LogIn className="h-3.5 w-3.5" />
                Sign in
              </Link>
              <Link
                href="/signup"
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                <UserPlus className="h-3.5 w-3.5" />
                Sign up
              </Link>
            </>
          ) : (
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              Open Role Dashboard
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          )}
          <button
            type="button"
            onClick={() => setCopilotOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Sparkles className="h-3.5 w-3.5 text-indigo-600" />
            Ask Copilot
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <section
        aria-label="Key Performance Indicators"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5"
      >
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div
              key={kpi.label}
              className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs transition-all hover:-translate-y-0.5 hover:shadow-sm"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500">
                  {kpi.label}
                </span>
                <div
                  className={`flex h-8 w-8 items-center justify-center rounded-lg ${kpi.accent}`}
                >
                  <Icon className="h-4 w-4" />
                </div>
              </div>
              {kpisLoading ? (
                <div className="mt-2 h-7 w-24 animate-pulse rounded bg-slate-200" />
              ) : (
                <div className="mt-2 text-2xl font-bold tracking-tight text-slate-900">
                  {kpi.value}
                </div>
              )}
              <p className="mt-1 text-[11px] font-medium text-slate-500">
                {kpi.delta}
              </p>
            </div>
          );
        })}
      </section>

      {/* Module Highlights */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {moduleHighlights.map((mod) => {
          const Icon = mod.icon;
          return (
            <Link
              key={mod.title}
              href={mod.href}
              className="group rounded-xl border border-slate-200 bg-white p-4 shadow-xs transition-all hover:border-indigo-300 hover:shadow-sm"
            >
              <div className="flex items-center justify-between">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-700 group-hover:bg-indigo-50 group-hover:text-indigo-600 transition-colors">
                  <Icon className="h-4 w-4" />
                </div>
                <ArrowUpRight className="h-4 w-4 text-slate-400 group-hover:text-indigo-600" />
              </div>
              <h2 className="mt-3 text-sm font-bold text-slate-900">
                {mod.title}
              </h2>
              <p className="mt-1 text-xs text-slate-500 leading-relaxed">
                {mod.description}
              </p>
            </Link>
          );
        })}
      </section>

      {/* Revenue vs Spend Chart + Recent Activity Preview */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <section className="lg:col-span-2 rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-indigo-600" />
                Revenue vs. Procurement Spend
              </h2>
              <p className="text-xs text-slate-500">
                6-month rolling comparison (USD)
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs">
              <span className="flex items-center gap-1.5 text-slate-600">
                <span className="h-2.5 w-2.5 rounded-sm bg-indigo-600" />
                Revenue
              </span>
              <span className="flex items-center gap-1.5 text-slate-600">
                <span className="h-2.5 w-2.5 rounded-sm bg-slate-300" />
                Procurement Spend
              </span>
            </div>
          </div>

          <div className="grid grid-cols-6 gap-3 items-end h-52 pt-4 border-b border-slate-100 pb-2">
            {REVENUE_VS_SPEND_SERIES.map((item) => {
              const revHeight = Math.round((item.revenue / maxChartVal) * 100);
              const spendHeight = Math.round((item.spend / maxChartVal) * 100);
              return (
                <div
                  key={item.month}
                  className="flex flex-col items-center h-full justify-end gap-2 group"
                >
                  <div className="flex items-end gap-1.5 h-full w-full justify-center">
                    <div
                      title={`Revenue: ${formatCurrency(item.revenue)}`}
                      style={{ height: `${revHeight}%` }}
                      className="w-4 sm:w-6 rounded-t-md bg-indigo-600 transition-all group-hover:bg-indigo-500"
                    />
                    <div
                      title={`Spend: ${formatCurrency(item.spend)}`}
                      style={{ height: `${spendHeight}%` }}
                      className="w-4 sm:w-6 rounded-t-md bg-slate-300 transition-all group-hover:bg-slate-400"
                    />
                  </div>
                  <span className="text-[11px] font-medium text-slate-500">
                    {item.month}
                  </span>
                </div>
              );
            })}
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-slate-900">
              Recent Activity
            </h2>
            <Link
              href="/audit-trail"
              className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-700"
            >
              Audit log
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="flex-1 space-y-2.5">
            {auditEvents.slice(0, 4).map((ev) => (
              <div
                key={ev.id}
                className="rounded-lg border border-slate-100 bg-slate-50/70 p-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-semibold text-indigo-700">
                    {ev.entityRef}
                  </span>
                  <StatusBadge status={ev.module} />
                </div>
                <p className="mt-1 text-xs font-medium text-slate-800">
                  {ev.action}
                </p>
                <p className="mt-0.5 text-[11px] text-slate-500">{ev.actor}</p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
