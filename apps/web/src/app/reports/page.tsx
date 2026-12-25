"use client";

import React, { useState } from "react";
import { BarChart3, Download, Check } from "lucide-react";
import { useErp } from "@/context/ErpContext";
import { AccessDenied } from "@/components/ui/AccessDenied";
import { formatCurrency } from "@/lib/utils";

export default function ReportsPage() {
  const { warehouses, invoices, purchaseOrders, canAccess } = useErp();
  const [downloadedId, setDownloadedId] = useState<string | null>(null);

  if (!canAccess("reports")) {
    return <AccessDenied moduleName="reports" />;
  }

  const totalInventory = warehouses.reduce((s, w) => s + w.totalValue, 0);
  const totalSales = invoices.reduce((s, i) => s + i.amount, 0);
  const totalSpend = purchaseOrders
    .filter((p) => p.status !== "Cancelled")
    .reduce((s, p) => s + p.totalAmount, 0);

  const reports = [
    {
      id: "rep-pl",
      title: "P&L Executive Summary (FY2026 Q4)",
      category: "Finance",
      metricLabel: "Operating Revenue",
      metricValue: formatCurrency(3480000),
      description: "Consolidated revenue, COGS, and operating expense breakdown across all branches.",
    },
    {
      id: "rep-inv",
      title: "Inventory Valuation & Aging",
      category: "Inventory",
      metricLabel: "Total Stock Value",
      metricValue: formatCurrency(totalInventory),
      description: "Weighted-average SKU valuation across NA-East, EMEA, and APAC warehouses.",
    },
    {
      id: "rep-proc",
      title: "Procurement Spend by Vendor",
      category: "Procurement",
      metricLabel: "Active PO Volume",
      metricValue: formatCurrency(totalSpend),
      description: "Committed purchase order spend, vendor lead-time variance, and payment terms.",
    },
    {
      id: "rep-ar",
      title: "Order-to-Cash & AR Aging",
      category: "Sales",
      metricLabel: "Invoiced Total",
      metricValue: formatCurrency(totalSales),
      description: "3-way match compliance and customer receivables aging buckets (0-30, 31-60, 60+).",
    },
  ];

  const handleExport = (id: string) => {
    setDownloadedId(id);
    setTimeout(() => setDownloadedId(null), 2000);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-slate-900 flex items-center gap-2">
          <BarChart3 className="h-5 w-5 text-indigo-600" />
          Financial & Operational Reports
        </h1>
        <p className="text-xs text-slate-500">
          Audit-ready summaries across Finance, Procurement, Inventory, and Sales.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        {reports.map((rep) => (
          <div
            key={rep.id}
            className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-xs"
          >
            <div>
              <div className="flex items-center justify-between">
                <span className="rounded-md bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-indigo-700">
                  {rep.category}
                </span>
                <span className="text-xs font-medium text-slate-500">
                  {rep.metricLabel}:{" "}
                  <strong className="text-slate-900">{rep.metricValue}</strong>
                </span>
              </div>
              <h2 className="mt-3 text-base font-bold text-slate-900">
                {rep.title}
              </h2>
              <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                {rep.description}
              </p>
            </div>

            <div className="mt-5 flex justify-end border-t border-slate-100 pt-3">
              <button
                type="button"
                onClick={() => handleExport(rep.id)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
              >
                {downloadedId === rep.id ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                    Exported CSV
                  </>
                ) : (
                  <>
                    <Download className="h-3.5 w-3.5" />
                    Export CSV
                  </>
                )}
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
