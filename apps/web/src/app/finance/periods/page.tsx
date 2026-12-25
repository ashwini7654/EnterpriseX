"use client";

import React from "react";
import { CalendarClock, Lock } from "lucide-react";
import { useErp } from "@/context/ErpContext";
import { AccessDenied } from "@/components/ui/AccessDenied";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { formatDate } from "@/lib/utils";

export default function FinancialPeriodsPage() {
  const { periods, cyclePeriodStatus, canAccess, canAct } = useErp();

  if (!canAccess("finance")) {
    return <AccessDenied moduleName="finance" />;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-slate-900 flex items-center gap-2">
          <CalendarClock className="h-5 w-5 text-indigo-600" />
          Financial Periods
        </h1>
        <p className="text-xs text-slate-500">
          Manage fiscal period lock states to protect closed general ledger balances.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {periods.map((period) => (
          <div
            key={period.id}
            className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-xs"
          >
            <div>
              <div className="flex items-center gap-2.5">
                <h2 className="text-sm font-bold text-slate-900">{period.name}</h2>
                <StatusBadge status={period.status} />
              </div>
              <p className="mt-1 text-xs text-slate-500">
                {formatDate(period.startDate)} — {formatDate(period.endDate)}
              </p>
              {period.closedBy && (
                <p className="mt-1 text-[11px] text-slate-400">
                  Last updated by {period.closedBy}
                </p>
              )}
            </div>

            {canAct("lock_period") && (
              <button
                type="button"
                onClick={() => cyclePeriodStatus(period.id)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
              >
                <Lock className="h-3.5 w-3.5" />
                Cycle Lock
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
