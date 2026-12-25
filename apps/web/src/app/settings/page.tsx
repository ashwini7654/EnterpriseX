"use client";

import React from "react";
import { Settings, Shield, Sparkles } from "lucide-react";
import { useErp } from "@/context/ErpContext";
import { AccessDenied } from "@/components/ui/AccessDenied";
import { ALL_ROLES, ROLE_DEFINITIONS } from "@/lib/rbac";

export default function SettingsPage() {
  const { canAccess, aiEnabled, setAiEnabled, orgContext } = useErp();

  if (!canAccess("settings")) {
    return <AccessDenied moduleName="settings" />;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-slate-900 flex items-center gap-2">
          <Settings className="h-5 w-5 text-indigo-600" />
          ERP Governance & Settings
        </h1>
        <p className="text-xs text-slate-500">
          Organization defaults, RBAC matrix, and AI Copilot feature flags.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* AI Feature Flag */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs space-y-3">
          <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-indigo-600" />
            AI Copilot Configuration
          </h2>
          <p className="text-xs text-slate-600">
            Control whether the contextual AI Copilot drawer is enabled across the ERP workspace. Disabling it gracefully falls back to standard manual workflows.
          </p>
          <label className="inline-flex items-center gap-2.5 pt-2 cursor-pointer">
            <input
              type="checkbox"
              checked={aiEnabled}
              onChange={(e) => setAiEnabled(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
            />
            <span className="text-xs font-semibold text-slate-800">
              Enable AI-Assisted ERP Copilot
            </span>
          </label>
        </div>

        {/* Active Org Context */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs space-y-2">
          <h2 className="text-sm font-bold text-slate-900">
            Active Entity & Currency
          </h2>
          <div className="text-xs text-slate-600 space-y-1">
            <p>Organization: <strong className="text-slate-900">{orgContext.org}</strong></p>
            <p>Branch: <strong className="text-slate-900">{orgContext.branch}</strong></p>
            <p>Default Warehouse: <strong className="font-mono text-slate-900">{orgContext.warehouse}</strong></p>
            <p>Reporting Currency: <strong className="text-slate-900">{orgContext.currency}</strong></p>
          </div>
        </div>
      </div>

      {/* RBAC Matrix */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
        <div className="border-b border-slate-200 px-5 py-4 flex items-center gap-2">
          <Shield className="h-4 w-4 text-indigo-600" />
          <h2 className="text-sm font-bold text-slate-900">
            Role-Based Access Control (RBAC) Matrix
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] tracking-wider">
              <tr>
                <th className="px-5 py-3 font-semibold">Role</th>
                <th className="px-5 py-3 font-semibold">Approval Limit</th>
                <th className="px-5 py-3 font-semibold">Permitted Modules</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {ALL_ROLES.map((r) => {
                const def = ROLE_DEFINITIONS[r];
                return (
                  <tr key={r}>
                    <td className="px-5 py-3.5 font-semibold text-slate-900">
                      {r}
                    </td>
                    <td className="px-5 py-3.5 font-mono text-slate-700">
                      {def.approvalLimit === null
                        ? "Unlimited"
                        : def.approvalLimit === 0
                        ? "None"
                        : `$${def.approvalLimit.toLocaleString()}`}
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex flex-wrap gap-1">
                        {def.allowedModules.map((m) => (
                          <span
                            key={m}
                            className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-medium capitalize text-slate-700"
                          >
                            {m}
                          </span>
                        ))}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
