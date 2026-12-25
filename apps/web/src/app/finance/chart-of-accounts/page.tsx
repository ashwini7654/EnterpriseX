"use client";

import React, { useState } from "react";
import { BookOpen } from "lucide-react";
import { useErp } from "@/context/ErpContext";
import { AccessDenied } from "@/components/ui/AccessDenied";
import { CHART_OF_ACCOUNTS } from "@/lib/mock-data";
import { formatCurrency } from "@/lib/utils";

export default function ChartOfAccountsPage() {
  const { canAccess } = useErp();
  const [typeFilter, setTypeFilter] = useState("All");

  if (!canAccess("finance")) {
    return <AccessDenied moduleName="finance" />;
  }

  const filtered = CHART_OF_ACCOUNTS.filter(
    (acc) => typeFilter === "All" || acc.type === typeFilter
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-slate-900 flex items-center gap-2">
          <BookOpen className="h-5 w-5 text-indigo-600" />
          Chart of Accounts
        </h1>
        <p className="text-xs text-slate-500">
          Hierarchical double-entry general ledger account structure.
        </p>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {["All", "Asset", "Liability", "Equity", "Revenue", "Expense"].map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTypeFilter(t)}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium ${
              typeFilter === t
                ? "bg-slate-900 text-white"
                : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      <div className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] tracking-wider">
            <tr>
              <th className="px-5 py-3 font-semibold">Account Code</th>
              <th className="px-5 py-3 font-semibold">Account Name</th>
              <th className="px-5 py-3 font-semibold">Type</th>
              <th className="px-5 py-3 font-semibold text-right">Balance</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.map((acc) => {
              const isChild = Boolean(acc.parentCode);
              return (
                <tr key={acc.code} className="hover:bg-slate-50/70">
                  <td className="px-5 py-3.5 font-mono font-semibold text-indigo-700">
                    {acc.code}
                  </td>
                  <td className="px-5 py-3.5">
                    <span
                      className={
                        isChild
                          ? "pl-5 text-slate-700"
                          : "font-bold text-slate-900"
                      }
                    >
                      {isChild ? `↳ ${acc.name}` : acc.name}
                    </span>
                  </td>
                  <td className="px-5 py-3.5">
                    <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                      {acc.type}
                    </span>
                  </td>
                  <td className="px-5 py-3.5 text-right font-mono font-semibold text-slate-900">
                    {formatCurrency(acc.balance)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
