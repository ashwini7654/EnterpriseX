"use client";

import React from "react";
import { CreditCard } from "lucide-react";
import { useErp } from "@/context/ErpContext";
import { AccessDenied } from "@/components/ui/AccessDenied";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { formatCurrency, formatDate } from "@/lib/utils";

export default function SalesPaymentsPage() {
  const { payments, canAccess } = useErp();

  if (!canAccess("sales")) {
    return <AccessDenied moduleName="sales" />;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-slate-900 flex items-center gap-2">
          <CreditCard className="h-5 w-5 text-indigo-600" />
          Customer Payments
        </h1>
        <p className="text-xs text-slate-500">
          Settled wire transfers, ACH receipts, and invoice allocations.
        </p>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] tracking-wider">
              <tr>
                <th className="px-5 py-3 font-semibold">Payment Ref</th>
                <th className="px-5 py-3 font-semibold">Invoice #</th>
                <th className="px-5 py-3 font-semibold">Customer</th>
                <th className="px-5 py-3 font-semibold">Date</th>
                <th className="px-5 py-3 font-semibold">Method</th>
                <th className="px-5 py-3 font-semibold">Amount</th>
                <th className="px-5 py-3 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {payments.map((p) => (
                <tr key={p.id} className="hover:bg-slate-50/70">
                  <td className="px-5 py-3.5 font-mono font-semibold text-indigo-700">
                    {p.paymentRef}
                  </td>
                  <td className="px-5 py-3.5 font-mono text-slate-700">
                    {p.invoiceNumber}
                  </td>
                  <td className="px-5 py-3.5 font-medium text-slate-900">
                    {p.customer}
                  </td>
                  <td className="px-5 py-3.5 text-slate-600">
                    {formatDate(p.date)}
                  </td>
                  <td className="px-5 py-3.5 text-slate-600">{p.method}</td>
                  <td className="px-5 py-3.5 font-semibold text-slate-900">
                    {formatCurrency(p.amount)}
                  </td>
                  <td className="px-5 py-3.5">
                    <StatusBadge status={p.status} />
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
