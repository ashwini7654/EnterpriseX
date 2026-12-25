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
  Plus,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import { useErp } from "@/context/ErpContext";
import { StatusBadge } from "@/components/ui/StatusBadge";
import {
  formatCompactCurrency,
  formatCurrency,
  formatDate,
} from "@/lib/utils";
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

export default function DashboardPage() {
  const {
    role,
    authenticatedUser,
    accessToken,
    orgContext,
    purchaseOrders,
    warehouses,
    invoices,
    approvals,
    auditEvents,
    canAct,
    setCopilotOpen,
  } = useErp();

  const { data: liveKpis, isLoading: kpisLoading } = useQuery<ReportingKpisResponse | null>({
    queryKey: ["reporting-kpis", authenticatedUser?.id, role],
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

  const pendingApprovals = approvals.filter(
    (a) => a.status === "Pending Approval"
  );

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

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Executive Overview
          </h1>
          <p className="text-xs text-slate-500">
            {orgContext.org} • {orgContext.branch} • Signed in as{" "}
            <span className="font-semibold text-slate-700">
              {authenticatedUser?.fullName ?? role}
            </span>{" "}
            ({role})
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canAct("create_po") && (
            <Link
              href="/procurement/purchase-orders"
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-indigo-700"
            >
              <Plus className="h-3.5 w-3.5" />
              New Purchase Order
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
              className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs transition-shadow hover:shadow-sm"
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

      {/* Main Grid: Revenue vs Spend Chart + Approval Queue Preview */}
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
              Approval Queue
            </h2>
            <Link
              href="/approvals"
              className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-700"
            >
              View all
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="flex-1 space-y-3">
            {pendingApprovals.slice(0, 4).map((item) => (
              <div
                key={item.id}
                className="rounded-lg border border-slate-100 bg-slate-50/70 p-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-semibold text-slate-900">
                    {item.reference}
                  </span>
                  <StatusBadge status={item.status} />
                </div>
                <p className="mt-1 text-xs text-slate-600 line-clamp-1">
                  {item.summary}
                </p>
                <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500">
                  <span>{item.requester}</span>
                  <span className="font-semibold text-slate-800">
                    {item.amount > 0 ? formatCurrency(item.amount) : "Compliance"}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Recent Cross-Module Transactions & Quick Actions */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <section className="lg:col-span-2 rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
            <h2 className="text-sm font-semibold text-slate-900">
              Recent Cross-Module Transactions
            </h2>
            <Link
              href="/audit-trail"
              className="text-xs font-medium text-indigo-600 hover:text-indigo-700"
            >
              Full Audit Log
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] tracking-wider">
                <tr>
                  <th className="px-5 py-3 font-semibold">Reference</th>
                  <th className="px-5 py-3 font-semibold">Module</th>
                  <th className="px-5 py-3 font-semibold">Action</th>
                  <th className="px-5 py-3 font-semibold">Actor</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {auditEvents.slice(0, 5).map((ev) => (
                  <tr key={ev.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3 font-mono font-medium text-indigo-700">
                      {ev.entityRef}
                    </td>
                    <td className="px-5 py-3 text-slate-600">{ev.module}</td>
                    <td className="px-5 py-3 text-slate-900 font-medium">
                      {ev.action}
                    </td>
                    <td className="px-5 py-3 text-slate-500">{ev.actor}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <h2 className="text-sm font-semibold text-slate-900 mb-3">
            Quick Module Shortcuts
          </h2>
          <div className="space-y-2">
            {[
              { label: "Vendors & Onboarding", href: "/procurement/vendors", sub: "Manage supplier directory" },
              { label: "Stock Movement Ledger", href: "/inventory/stock-ledger", sub: "Track receipts & adjustments" },
              { label: "Sales Invoices & 3-Way Match", href: "/sales/invoices", sub: "Record customer settlements" },
              { label: "General Ledger & Periods", href: "/finance/journal-entries", sub: "Review balanced debit/credit JEs" },
            ].map((sc) => (
              <Link
                key={sc.href}
                href={sc.href}
                className="flex items-center justify-between rounded-lg border border-slate-200 p-3 hover:border-indigo-300 hover:bg-indigo-50/40 transition-colors"
              >
                <div>
                  <p className="text-xs font-semibold text-slate-900">{sc.label}</p>
                  <p className="text-[11px] text-slate-500">{sc.sub}</p>
                </div>
                <ArrowUpRight className="h-4 w-4 text-slate-400" />
              </Link>
            ))}
          </div>
          <p className="mt-4 text-[11px] text-slate-400">
            Last ledger sync: {formatDate("2026-12-25")}
          </p>
        </section>
      </div>
    </div>
  );
}
