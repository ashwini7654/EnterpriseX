"use client";

import React, { useMemo, useState } from "react";
import { Boxes, Search } from "lucide-react";
import { useErp } from "@/context/ErpContext";
import { AccessDenied } from "@/components/ui/AccessDenied";
import { EmptyState } from "@/components/ui/DataTableStates";
import { formatCurrency, formatDate } from "@/lib/utils";

export default function StockLedgerPage() {
  const { stockMovements, canAccess } = useErp();
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("All");

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return stockMovements.filter((sm) => {
      const matchesSearch =
        !q ||
        sm.sku.toLowerCase().includes(q) ||
        sm.itemName.toLowerCase().includes(q) ||
        sm.reference.toLowerCase().includes(q);
      const matchesType = typeFilter === "All" || sm.type === typeFilter;
      return matchesSearch && matchesType;
    });
  }, [stockMovements, search, typeFilter]);

  if (!canAccess("inventory")) {
    return <AccessDenied moduleName="inventory" />;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-slate-900 flex items-center gap-2">
          <Boxes className="h-5 w-5 text-indigo-600" />
          Stock Movement Ledger
        </h1>
        <p className="text-xs text-slate-500">
          Real-time perpetual inventory receipts, issues, transfers, and valuation adjustments.
        </p>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="relative flex-1 max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search SKU, item name, reference..."
            className="w-full rounded-lg border border-slate-200 bg-slate-50 pl-8 pr-3 py-1.5 text-xs focus:border-indigo-500 focus:bg-white focus:outline-none"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {["All", "Receipt", "Issue", "Adjustment", "Transfer"].map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTypeFilter(t)}
              className={`rounded-lg px-2.5 py-1.5 text-xs font-medium ${
                typeFilter === t
                  ? "bg-slate-900 text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
        {filtered.length === 0 ? (
          <EmptyState
            title="No stock movements found"
            description="Adjust your SKU search or movement type filter."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] tracking-wider">
                <tr>
                  <th className="px-5 py-3 font-semibold">Date</th>
                  <th className="px-5 py-3 font-semibold">SKU / Item</th>
                  <th className="px-5 py-3 font-semibold">Warehouse</th>
                  <th className="px-5 py-3 font-semibold">Type</th>
                  <th className="px-5 py-3 font-semibold">Qty Delta</th>
                  <th className="px-5 py-3 font-semibold">Valuation Impact</th>
                  <th className="px-5 py-3 font-semibold">Reference</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((sm) => (
                  <tr key={sm.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3.5 text-slate-600">
                      {formatDate(sm.date)}
                    </td>
                    <td className="px-5 py-3.5">
                      <p className="font-mono font-semibold text-indigo-700">
                        {sm.sku}
                      </p>
                      <p className="text-[11px] text-slate-600">{sm.itemName}</p>
                    </td>
                    <td className="px-5 py-3.5 font-mono text-slate-600">
                      {sm.warehouse}
                    </td>
                    <td className="px-5 py-3.5">
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                        {sm.type}
                      </span>
                    </td>
                    <td
                      className={`px-5 py-3.5 font-mono font-semibold ${
                        sm.qtyDelta >= 0 ? "text-emerald-700" : "text-rose-700"
                      }`}
                    >
                      {sm.qtyDelta > 0 ? `+${sm.qtyDelta}` : sm.qtyDelta}
                    </td>
                    <td className="px-5 py-3.5 font-semibold text-slate-900">
                      {formatCurrency(sm.valuationImpact)}
                    </td>
                    <td className="px-5 py-3.5 font-mono text-slate-500">
                      {sm.reference}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
