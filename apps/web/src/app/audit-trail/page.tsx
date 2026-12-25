"use client";

import React, { useMemo, useState } from "react";
import { History, Search } from "lucide-react";
import { useErp } from "@/context/ErpContext";
import { AccessDenied } from "@/components/ui/AccessDenied";
import { EmptyState } from "@/components/ui/DataTableStates";

export default function AuditTrailPage() {
  const { auditEvents, canAccess } = useErp();
  const [search, setSearch] = useState("");

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return auditEvents.filter(
      (ev) =>
        !q ||
        ev.actor.toLowerCase().includes(q) ||
        ev.action.toLowerCase().includes(q) ||
        ev.entityRef.toLowerCase().includes(q) ||
        ev.details.toLowerCase().includes(q)
    );
  }, [auditEvents, search]);

  if (!canAccess("audit-trail")) {
    return <AccessDenied moduleName="audit-trail" />;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-slate-900 flex items-center gap-2">
          <History className="h-5 w-5 text-indigo-600" />
          Immutable Audit Trail
        </h1>
        <p className="text-xs text-slate-500">
          Chronological record of all state-changing ERP actions, approvals, and ledger postings.
        </p>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="relative max-w-md">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search actor, entity ref, action..."
            className="w-full rounded-lg border border-slate-200 bg-slate-50 pl-8 pr-3 py-1.5 text-xs focus:border-indigo-500 focus:bg-white focus:outline-none"
          />
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        {filtered.length === 0 ? (
          <EmptyState
            title="No audit events match your search"
            description="Try a different actor name, module, or reference ID."
          />
        ) : (
          <ol className="relative border-l border-slate-200 ml-2 space-y-6">
            {filtered.map((ev) => (
              <li key={ev.id} className="ml-5">
                <span className="absolute -left-1.5 mt-1.5 h-3 w-3 rounded-full border-2 border-white bg-indigo-600" />
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-semibold text-slate-900">{ev.action}</span>
                  <span className="font-mono rounded bg-indigo-50 px-1.5 py-0.5 text-[11px] font-medium text-indigo-700">
                    {ev.entityRef}
                  </span>
                  <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                    {ev.module}
                  </span>
                  <span className="ml-auto font-mono text-[11px] text-slate-400">
                    {ev.timestamp}
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-600">{ev.details}</p>
                <p className="mt-0.5 text-[11px] text-slate-400">
                  Actor: {ev.actor} ({ev.role})
                </p>
              </li>
            ))}
          </ol>
        )}
      </div>
    </div>
  );
}
