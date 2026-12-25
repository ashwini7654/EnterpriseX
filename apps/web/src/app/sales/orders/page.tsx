"use client";

import React from "react";
import { TrendingUp } from "lucide-react";
import { useErp } from "@/context/ErpContext";
import { AccessDenied } from "@/components/ui/AccessDenied";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { formatCurrency, formatDate } from "@/lib/utils";

export default function SalesOrdersPage() {
  const { salesOrders, canAccess } = useErp();

  if (!canAccess("sales")) {
    return <AccessDenied moduleName="sales" />;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-slate-900 flex items-center gap-2">
          <TrendingUp className="h-5 w-5 text-indigo-600" />
          Sales Orders (Order-to-Cash)
        </h1>
        <p className="text-xs text-slate-500">
          Track enterprise customer orders from allocation through fulfillment.
        </p>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] tracking-wider">
              <tr>
                <th className="px-5 py-3 font-semibold">Order #</th>
                <th className="px-5 py-3 font-semibold">Customer</th>
                <th className="px-5 py-3 font-semibold">Order Date</th>
                <th className="px-5 py-3 font-semibold">Fulfillment</th>
                <th className="px-5 py-3 font-semibold">Total</th>
                <th className="px-5 py-3 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {salesOrders.map((so) => (
                <tr key={so.id} className="hover:bg-slate-50/70">
                  <td className="px-5 py-3.5 font-mono font-semibold text-indigo-700">
                    {so.orderNumber}
                  </td>
                  <td className="px-5 py-3.5">
                    <p className="font-semibold text-slate-900">{so.customer}</p>
                    <p className="text-[11px] text-slate-500">Owner: {so.owner}</p>
                  </td>
                  <td className="px-5 py-3.5 text-slate-600">
                    {formatDate(so.orderDate)}
                  </td>
                  <td className="px-5 py-3.5">
                    <StatusBadge status={so.fulfillmentStatus} />
                  </td>
                  <td className="px-5 py-3.5 font-semibold text-slate-900">
                    {formatCurrency(so.totalAmount)}
                  </td>
                  <td className="px-5 py-3.5">
                    <StatusBadge status={so.status} />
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
