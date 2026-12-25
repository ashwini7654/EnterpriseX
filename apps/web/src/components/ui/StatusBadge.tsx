"use client";

import React from "react";
import { cn } from "@/lib/utils";

const STATUS_STYLES: Record<string, string> = {
  Draft: "bg-slate-100 text-slate-700 border-slate-200",
  "Pending Approval": "bg-amber-50 text-amber-800 border-amber-200",
  "Pending Receipt": "bg-amber-50 text-amber-800 border-amber-200",
  "Pending QC": "bg-amber-50 text-amber-800 border-amber-200",
  Approved: "bg-indigo-50 text-indigo-700 border-indigo-200",
  Posted: "bg-sky-50 text-sky-700 border-sky-200",
  "In Transit": "bg-sky-50 text-sky-700 border-sky-200",
  Allocated: "bg-indigo-50 text-indigo-700 border-indigo-200",
  Paid: "bg-emerald-50 text-emerald-700 border-emerald-200",
  Passed: "bg-emerald-50 text-emerald-700 border-emerald-200",
  Delivered: "bg-emerald-50 text-emerald-700 border-emerald-200",
  "3-Way Matched": "bg-emerald-50 text-emerald-700 border-emerald-200",
  Operational: "bg-emerald-50 text-emerald-700 border-emerald-200",
  Open: "bg-emerald-50 text-emerald-700 border-emerald-200",
  "Soft-Closed": "bg-amber-50 text-amber-800 border-amber-200",
  "Near Capacity": "bg-amber-50 text-amber-800 border-amber-200",
  "Partial Variance": "bg-rose-50 text-rose-700 border-rose-200",
  Variance: "bg-rose-50 text-rose-700 border-rose-200",
  Locked: "bg-slate-200 text-slate-800 border-slate-300",
  Cancelled: "bg-rose-50 text-rose-700 border-rose-200",
};

export function StatusBadge({
  status,
  className,
}: {
  status: string;
  className?: string;
}) {
  const style =
    STATUS_STYLES[status] ?? "bg-slate-100 text-slate-700 border-slate-200";
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap",
        style,
        className
      )}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current opacity-75" />
      {status}
    </span>
  );
}
