"use client";

import React from "react";
import { PackageCheck } from "lucide-react";
import { useErp } from "@/context/ErpContext";
import { AccessDenied } from "@/components/ui/AccessDenied";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { formatDate } from "@/lib/utils";

export default function GoodsReceiptsPage() {
  const { goodsReceipts, canAccess } = useErp();

  if (!canAccess("procurement")) {
    return <AccessDenied moduleName="procurement" />;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-slate-900 flex items-center gap-2">
          <PackageCheck className="h-5 w-5 text-indigo-600" />
          Goods Receipts (GRN)
        </h1>
        <p className="text-xs text-slate-500">
          Inbound warehouse receiving logs and quality inspection status.
        </p>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] tracking-wider">
              <tr>
                <th className="px-5 py-3 font-semibold">GRN Number</th>
                <th className="px-5 py-3 font-semibold">PO Reference</th>
                <th className="px-5 py-3 font-semibold">Vendor</th>
                <th className="px-5 py-3 font-semibold">Warehouse</th>
                <th className="px-5 py-3 font-semibold">Received Date</th>
                <th className="px-5 py-3 font-semibold">QC Status</th>
                <th className="px-5 py-3 font-semibold">Posting Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {goodsReceipts.map((grn) => (
                <tr key={grn.id} className="hover:bg-slate-50/70">
                  <td className="px-5 py-3.5 font-mono font-semibold text-indigo-700">
                    {grn.grnNumber}
                  </td>
                  <td className="px-5 py-3.5 font-mono text-slate-700">
                    {grn.poNumber}
                  </td>
                  <td className="px-5 py-3.5 font-medium text-slate-900">
                    {grn.vendorName}
                  </td>
                  <td className="px-5 py-3.5 font-mono text-slate-600">
                    {grn.warehouse}
                  </td>
                  <td className="px-5 py-3.5 text-slate-600">
                    {formatDate(grn.receivedDate)} ({grn.receivedBy})
                  </td>
                  <td className="px-5 py-3.5">
                    <StatusBadge status={grn.qcStatus} />
                  </td>
                  <td className="px-5 py-3.5">
                    <StatusBadge status={grn.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
