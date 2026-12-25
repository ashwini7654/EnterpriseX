"use client";

import React from "react";
import { FileSpreadsheet, CheckCircle2 } from "lucide-react";
import { useErp } from "@/context/ErpContext";
import { AccessDenied } from "@/components/ui/AccessDenied";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { formatCurrency, formatDate } from "@/lib/utils";

export default function JournalEntriesPage() {
  const { journalEntries, postJournalEntry, canAccess, canAct } = useErp();

  if (!canAccess("finance")) {
    return <AccessDenied moduleName="finance" />;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-slate-900 flex items-center gap-2">
          <FileSpreadsheet className="h-5 w-5 text-indigo-600" />
          Journal Entries
        </h1>
        <p className="text-xs text-slate-500">
          Balanced debit & credit ledger postings across Procurement, Sales, and Inventory.
        </p>
      </div>

      <div className="space-y-4">
        {journalEntries.map((je) => {
          const totalDebit = je.lines.reduce((s, l) => s + l.debit, 0);
          const totalCredit = je.lines.reduce((s, l) => s + l.credit, 0);
          const balanced = Math.abs(totalDebit - totalCredit) < 0.01;

          return (
            <div
              key={je.id}
              className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden"
            >
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between border-b border-slate-200 bg-slate-50/70 px-5 py-3.5">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="font-mono text-xs font-bold text-indigo-700">
                    {je.entryNumber}
                  </span>
                  <StatusBadge status={je.status} />
                  <span className="rounded bg-slate-200/70 px-2 py-0.5 text-[10px] font-semibold text-slate-700">
                    {je.sourceModule}
                  </span>
                  <span className="text-xs text-slate-500">
                    {formatDate(je.date)}
                  </span>
                </div>

                <div className="flex items-center gap-3">
                  <span
                    className={`text-[11px] font-medium ${
                      balanced ? "text-emerald-700" : "text-rose-700"
                    }`}
                  >
                    {balanced ? "Balanced (DR = CR)" : "Out of Balance"}
                  </span>
                  {je.status === "Draft" && canAct("post_journal") && (
                    <button
                      type="button"
                      onClick={() => postJournalEntry(je.id)}
                      className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Post Entry
                    </button>
                  )}
                </div>
              </div>

              <div className="px-5 py-3 text-xs text-slate-600 border-b border-slate-100">
                {je.memo}
              </div>

              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50/50 text-slate-500 text-[10px] uppercase">
                  <tr>
                    <th className="px-5 py-2 font-semibold">Account</th>
                    <th className="px-5 py-2 font-semibold text-right">Debit</th>
                    <th className="px-5 py-2 font-semibold text-right">Credit</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {je.lines.map((line, i) => (
                    <tr key={i}>
                      <td className="px-5 py-2.5 text-slate-800">
                        <span className="font-mono text-slate-500 mr-2">
                          {line.accountCode}
                        </span>
                        {line.accountName}
                      </td>
                      <td className="px-5 py-2.5 text-right font-mono font-medium text-slate-900">
                        {line.debit > 0 ? formatCurrency(line.debit) : "—"}
                      </td>
                      <td className="px-5 py-2.5 text-right font-mono font-medium text-slate-900">
                        {line.credit > 0 ? formatCurrency(line.credit) : "—"}
                      </td>
                    </tr>
                  ))}
                  <tr className="bg-slate-50/80 font-semibold">
                    <td className="px-5 py-2 text-slate-700">Total</td>
                    <td className="px-5 py-2 text-right font-mono text-slate-900">
                      {formatCurrency(totalDebit)}
                    </td>
                    <td className="px-5 py-2 text-right font-mono text-slate-900">
                      {formatCurrency(totalCredit)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          );
        })}
      </div>
    </div>
  );
}
