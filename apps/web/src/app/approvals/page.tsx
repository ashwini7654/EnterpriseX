"use client";

import React from "react";
import { CheckSquare, Check, X, ShieldAlert } from "lucide-react";
import { useErp } from "@/context/ErpContext";
import { AccessDenied } from "@/components/ui/AccessDenied";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { ROLE_DEFINITIONS } from "@/lib/rbac";
import { formatCurrency, formatDate } from "@/lib/utils";

export default function ApprovalsPage() {
  const { approvals, resolveApproval, role, canAccess, canAct } = useErp();

  if (!canAccess("approvals")) {
    return <AccessDenied moduleName="approvals" />;
  }

  const roleDef = ROLE_DEFINITIONS[role];
  const limit = roleDef.approvalLimit;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 flex items-center gap-2">
            <CheckSquare className="h-5 w-5 text-indigo-600" />
            Approval Queue
          </h1>
          <p className="text-xs text-slate-500">
            Review and authorize pending Purchase Orders, Vendors, and Journal Entries.
          </p>
        </div>

        <div className="rounded-lg border border-indigo-200 bg-indigo-50 px-3.5 py-2 text-xs text-indigo-900">
          Your Approval Limit:{" "}
          <strong className="font-bold">
            {limit === null ? "Unlimited" : formatCurrency(limit)}
          </strong>
        </div>
      </div>

      <div className="space-y-3">
        {approvals.map((item) => {
          const exceedsLimit =
            limit !== null && item.amount > limit;
          const canApproveThis =
            canAct("approve_request") &&
            item.status === "Pending Approval" &&
            !exceedsLimit;

          return (
            <div
              key={item.id}
              className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-xs"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="font-mono text-xs font-bold text-indigo-700">
                    {item.reference}
                  </span>
                  <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-700">
                    {item.type}
                  </span>
                  <StatusBadge status={item.status} />
                </div>
                <p className="text-sm font-semibold text-slate-900">
                  {item.summary}
                </p>
                <p className="text-xs text-slate-500">
                  Requested by <strong className="text-slate-700">{item.requester}</strong> ({item.department}) on{" "}
                  {formatDate(item.submittedDate)}
                </p>
                {exceedsLimit && item.status === "Pending Approval" && (
                  <p className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-700 pt-1">
                    <ShieldAlert className="h-3.5 w-3.5" />
                    Exceeds your {formatCurrency(limit ?? 0)} role approval limit. Escalate to Finance Officer or ERP Admin.
                  </p>
                )}
              </div>

              <div className="flex items-center gap-4 shrink-0">
                <div className="text-right">
                  <span className="block text-[10px] uppercase text-slate-400 font-semibold">
                    Amount
                  </span>
                  <span className="text-base font-bold text-slate-900">
                    {item.amount > 0 ? formatCurrency(item.amount) : "N/A"}
                  </span>
                </div>

                {item.status === "Pending Approval" && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={!canApproveThis}
                      onClick={() => resolveApproval(item.id, "Approved")}
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <Check className="h-3.5 w-3.5" />
                      Approve
                    </button>
                    <button
                      type="button"
                      disabled={!canAct("approve_request")}
                      onClick={() => resolveApproval(item.id, "Cancelled")}
                      className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-40"
                    >
                      <X className="h-3.5 w-3.5" />
                      Reject
                    </button>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
