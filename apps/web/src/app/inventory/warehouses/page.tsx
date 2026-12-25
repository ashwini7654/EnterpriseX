"use client";

import React from "react";
import { Warehouse as WarehouseIcon, MapPin, User } from "lucide-react";
import { useErp } from "@/context/ErpContext";
import { AccessDenied } from "@/components/ui/AccessDenied";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { formatCurrency, formatNumber } from "@/lib/utils";

export default function WarehousesPage() {
  const { warehouses, canAccess } = useErp();

  if (!canAccess("inventory")) {
    return <AccessDenied moduleName="inventory" />;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-slate-900 flex items-center gap-2">
          <WarehouseIcon className="h-5 w-5 text-indigo-600" />
          Warehouses & Utilization
        </h1>
        <p className="text-xs text-slate-500">
          Global fulfillment centers, capacity utilization, and held inventory value.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
        {warehouses.map((wh) => (
          <div
            key={wh.id}
            className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs space-y-4"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="font-mono text-xs font-semibold text-indigo-700">
                  {wh.code}
                </span>
                <h2 className="text-sm font-bold text-slate-900 mt-0.5">
                  {wh.name}
                </h2>
              </div>
              <StatusBadge status={wh.status} />
            </div>

            <div>
              <div className="flex items-center justify-between text-xs mb-1.5">
                <span className="text-slate-500">Capacity Utilization</span>
                <span className="font-semibold text-slate-900">
                  {wh.capacityPct}%
                </span>
              </div>
              <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                <div
                  style={{ width: `${wh.capacityPct}%` }}
                  className={`h-full rounded-full ${
                    wh.capacityPct >= 85 ? "bg-amber-500" : "bg-indigo-600"
                  }`}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-100 text-xs">
              <div>
                <span className="text-slate-500 block text-[11px]">Active SKUs</span>
                <span className="font-semibold text-slate-900">
                  {formatNumber(wh.skuCount)}
                </span>
              </div>
              <div>
                <span className="text-slate-500 block text-[11px]">Total Value</span>
                <span className="font-semibold text-slate-900">
                  {formatCurrency(wh.totalValue)}
                </span>
              </div>
            </div>

            <div className="flex items-center justify-between text-[11px] text-slate-500 pt-2 border-t border-slate-100">
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3 w-3" />
                {wh.location}
              </span>
              <span className="inline-flex items-center gap-1">
                <User className="h-3 w-3" />
                {wh.manager}
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
