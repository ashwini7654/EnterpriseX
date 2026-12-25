"use client";

import React, { useState } from "react";
import { z } from "zod";
import { FileText, CreditCard, X } from "lucide-react";
import { useErp } from "@/context/ErpContext";
import { AccessDenied } from "@/components/ui/AccessDenied";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { formatCurrency, formatDate } from "@/lib/utils";
import { PaymentRecord, SalesInvoice } from "@/lib/mock-data";

const paymentSchema = z.object({
  amount: z.number().positive("Payment amount must be greater than zero."),
  method: z.enum(["ACH Wire", "SEPA Transfer", "Corporate Card"]),
});

export default function SalesInvoicesPage() {
  const { invoices, recordPayment, canAccess, canAct } = useErp();
  const [selectedInvoice, setSelectedInvoice] = useState<SalesInvoice | null>(
    null
  );
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState<PaymentRecord["method"]>("ACH Wire");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!canAccess("sales")) {
    return <AccessDenied moduleName="sales" />;
  }

  const openPaymentDrawer = (inv: SalesInvoice) => {
    setSelectedInvoice(inv);
    setAmount(String(inv.amount - inv.paidAmount));
    setErrorMsg(null);
  };

  const handleRecordPayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedInvoice) return;
    const parsed = paymentSchema.safeParse({
      amount: Number(amount),
      method,
    });
    if (!parsed.success) {
      setErrorMsg(parsed.error.errors[0]?.message ?? "Invalid payment amount.");
      return;
    }
    recordPayment(selectedInvoice.id, parsed.data.amount, parsed.data.method);
    setSelectedInvoice(null);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-slate-900 flex items-center gap-2">
          <FileText className="h-5 w-5 text-indigo-600" />
          Sales Invoices & Matching
        </h1>
        <p className="text-xs text-slate-500">
          3-way matching verification and customer payment settlement.
        </p>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] tracking-wider">
              <tr>
                <th className="px-5 py-3 font-semibold">Invoice #</th>
                <th className="px-5 py-3 font-semibold">Customer</th>
                <th className="px-5 py-3 font-semibold">Due Date</th>
                <th className="px-5 py-3 font-semibold">Total / Paid</th>
                <th className="px-5 py-3 font-semibold">Matching</th>
                <th className="px-5 py-3 font-semibold">Status</th>
                <th className="px-5 py-3 font-semibold text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {invoices.map((inv) => {
                const remaining = inv.amount - inv.paidAmount;
                return (
                  <tr key={inv.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3.5 font-mono font-semibold text-indigo-700">
                      {inv.invoiceNumber}
                    </td>
                    <td className="px-5 py-3.5">
                      <p className="font-semibold text-slate-900">{inv.customer}</p>
                      <p className="text-[11px] font-mono text-slate-500">
                        {inv.orderNumber}
                      </p>
                    </td>
                    <td className="px-5 py-3.5 text-slate-600">
                      {formatDate(inv.dueDate)}
                    </td>
                    <td className="px-5 py-3.5">
                      <p className="font-semibold text-slate-900">
                        {formatCurrency(inv.amount)}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        Paid: {formatCurrency(inv.paidAmount)}
                      </p>
                    </td>
                    <td className="px-5 py-3.5">
                      <StatusBadge status={inv.matchStatus} />
                    </td>
                    <td className="px-5 py-3.5">
                      <StatusBadge status={inv.status} />
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      {remaining > 0 ? (
                        <button
                          type="button"
                          disabled={!canAct("record_payment")}
                          onClick={() => openPaymentDrawer(inv)}
                          className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-100 disabled:opacity-40"
                        >
                          <CreditCard className="h-3 w-3" />
                          Record Payment
                        </button>
                      ) : (
                        <span className="text-[11px] font-medium text-emerald-600">
                          Settled
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Payment Recording Drawer */}
      {selectedInvoice && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Record Payment"
          className="fixed inset-0 z-50 flex justify-end bg-slate-950/50 backdrop-blur-xs"
        >
          <div className="flex h-full w-full max-w-md flex-col bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Record Payment
                </h2>
                <p className="text-xs text-slate-500">
                  {selectedInvoice.invoiceNumber} • {selectedInvoice.customer}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedInvoice(null)}
                className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleRecordPayment} className="flex-1 p-6 space-y-4">
              {errorMsg && (
                <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                  {errorMsg}
                </div>
              )}

              <div className="rounded-lg bg-slate-50 p-3 text-xs space-y-1">
                <div className="flex justify-between">
                  <span className="text-slate-500">Invoice Total:</span>
                  <span className="font-semibold">
                    {formatCurrency(selectedInvoice.amount)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Remaining Balance:</span>
                  <span className="font-bold text-indigo-700">
                    {formatCurrency(
                      selectedInvoice.amount - selectedInvoice.paidAmount
                    )}
                  </span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Payment Amount (USD)
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Payment Method
                </label>
                <select
                  value={method}
                  onChange={(e) =>
                    setMethod(e.target.value as PaymentRecord["method"])
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none"
                >
                  <option value="ACH Wire">ACH Wire</option>
                  <option value="SEPA Transfer">SEPA Transfer</option>
                  <option value="Corporate Card">Corporate Card</option>
                </select>
              </div>

              <div className="pt-4 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedInvoice(null)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                >
                  Post Payment
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
