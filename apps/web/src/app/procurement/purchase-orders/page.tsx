"use client";

import React, { useMemo, useState } from "react";
import { z } from "zod";
import { Plus, Search, ShoppingCart, Trash2, X } from "lucide-react";
import { useErp } from "@/context/ErpContext";
import { AccessDenied } from "@/components/ui/AccessDenied";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { EmptyState, PaginationBar } from "@/components/ui/DataTableStates";
import { formatCurrency, formatDate } from "@/lib/utils";
import { PurchaseOrderLine } from "@/lib/mock-data";

const poSchema = z.object({
  vendorId: z.string().min(1, "Select a vendor."),
  warehouse: z.string().min(1, "Select a destination warehouse."),
  expectedDate: z.string().min(1, "Expected delivery date is required."),
  lines: z
    .array(
      z.object({
        sku: z.string().min(2, "SKU required"),
        description: z.string().min(2, "Description required"),
        qty: z.number().min(1, "Qty >= 1"),
        unitPrice: z.number().positive("Price > 0"),
      })
    )
    .min(1, "At least one line item is required."),
});

export default function PurchaseOrdersPage() {
  const {
    purchaseOrders,
    vendors,
    warehouses,
    addPurchaseOrder,
    canAccess,
    canAct,
  } = useErp();

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [page, setPage] = useState(1);
  const pageSize = 5;

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [vendorId, setVendorId] = useState(vendors[0]?.id ?? "");
  const [warehouse, setWarehouse] = useState(warehouses[0]?.code ?? "WH-NYC-01");
  const [expectedDate, setExpectedDate] = useState("2027-01-05");
  const [lines, setLines] = useState<PurchaseOrderLine[]>([
    { sku: "SKU-1042", description: "CNC Machined Aluminum Chassis", qty: 10, unitPrice: 145 },
  ]);
  const [formError, setFormError] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return purchaseOrders.filter((po) => {
      const matchesSearch =
        !q ||
        po.poNumber.toLowerCase().includes(q) ||
        po.vendorName.toLowerCase().includes(q);
      const matchesStatus = statusFilter === "All" || po.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [purchaseOrders, search, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const paged = filtered.slice((page - 1) * pageSize, page * pageSize);

  const liveTotal = lines.reduce((sum, l) => sum + l.qty * l.unitPrice, 0);

  if (!canAccess("procurement")) {
    return <AccessDenied moduleName="procurement" />;
  }

  const updateLine = (idx: number, patch: Partial<PurchaseOrderLine>) => {
    setLines((prev) => prev.map((l, i) => (i === idx ? { ...l, ...patch } : l)));
  };

  const handleSubmitPo = (status: "Draft" | "Pending Approval") => {
    const parsed = poSchema.safeParse({
      vendorId,
      warehouse,
      expectedDate,
      lines,
    });

    if (!parsed.success) {
      setFormError(parsed.error.errors[0]?.message ?? "Invalid purchase order details.");
      return;
    }

    const vendor = vendors.find((v) => v.id === vendorId);
    addPurchaseOrder({
      vendorId,
      vendorName: vendor?.name ?? "Selected Vendor",
      warehouse,
      orderDate: new Date().toISOString().slice(0, 10),
      expectedDate,
      status,
      lines,
      totalAmount: liveTotal,
    });

    setFormError(null);
    setDrawerOpen(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 flex items-center gap-2">
            <ShoppingCart className="h-5 w-5 text-indigo-600" />
            Purchase Orders
          </h1>
          <p className="text-xs text-slate-500">
            Create, route for approval, and track inbound vendor orders.
          </p>
        </div>

        <button
          type="button"
          disabled={!canAct("create_po")}
          onClick={() => setDrawerOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Plus className="h-3.5 w-3.5" />
          Create Purchase Order
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="relative flex-1 max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search PO number or vendor..."
            className="w-full rounded-lg border border-slate-200 bg-slate-50 pl-8 pr-3 py-1.5 text-xs text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {["All", "Draft", "Pending Approval", "Approved", "Posted", "Paid", "Cancelled"].map(
            (st) => (
              <button
                key={st}
                type="button"
                onClick={() => {
                  setStatusFilter(st);
                  setPage(1);
                }}
                className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${
                  statusFilter === st
                    ? "bg-slate-900 text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                {st}
              </button>
            )
          )}
        </div>
      </div>

      {/* Table */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
        {paged.length === 0 ? (
          <EmptyState
            title="No purchase orders found"
            description="Adjust your filters or create a new purchase order."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] tracking-wider">
                <tr>
                  <th className="px-5 py-3 font-semibold">PO Number</th>
                  <th className="px-5 py-3 font-semibold">Vendor</th>
                  <th className="px-5 py-3 font-semibold">Warehouse</th>
                  <th className="px-5 py-3 font-semibold">Expected</th>
                  <th className="px-5 py-3 font-semibold">Items</th>
                  <th className="px-5 py-3 font-semibold">Total</th>
                  <th className="px-5 py-3 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {paged.map((po) => (
                  <tr key={po.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3.5 font-mono font-semibold text-indigo-700">
                      {po.poNumber}
                    </td>
                    <td className="px-5 py-3.5">
                      <p className="font-semibold text-slate-900">{po.vendorName}</p>
                      <p className="text-[11px] text-slate-500">
                        Req: {po.requestedBy}
                      </p>
                    </td>
                    <td className="px-5 py-3.5 font-mono text-slate-600">
                      {po.warehouse}
                    </td>
                    <td className="px-5 py-3.5 text-slate-600">
                      {formatDate(po.expectedDate)}
                    </td>
                    <td className="px-5 py-3.5 text-slate-600">
                      {po.lines.length} line(s)
                    </td>
                    <td className="px-5 py-3.5 font-semibold text-slate-900">
                      {formatCurrency(po.totalAmount)}
                    </td>
                    <td className="px-5 py-3.5">
                      <StatusBadge status={po.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <PaginationBar
          page={page}
          totalPages={totalPages}
          totalItems={filtered.length}
          onPageChange={setPage}
        />
      </div>

      {/* PO Creation Drawer */}
      {drawerOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Create Purchase Order"
          className="fixed inset-0 z-50 flex justify-end bg-slate-950/50 backdrop-blur-xs"
        >
          <div className="flex h-full w-full max-w-xl flex-col bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  New Purchase Order
                </h2>
                <p className="text-xs text-slate-500">
                  Add vendor, destination warehouse, and line items.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-5">
              {formError && (
                <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Vendor
                  </label>
                  <select
                    value={vendorId}
                    onChange={(e) => setVendorId(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none"
                  >
                    {vendors.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.name} ({v.paymentTerms})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Warehouse
                  </label>
                  <select
                    value={warehouse}
                    onChange={(e) => setWarehouse(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none"
                  >
                    {warehouses.map((w) => (
                      <option key={w.id} value={w.code}>
                        {w.code}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Expected Delivery Date
                </label>
                <input
                  type="date"
                  value={expectedDate}
                  onChange={(e) => setExpectedDate(e.target.value)}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-semibold text-slate-700">
                    Line Items
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setLines((prev) => [
                        ...prev,
                        { sku: "", description: "", qty: 1, unitPrice: 100 },
                      ])
                    }
                    className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-700"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add Line
                  </button>
                </div>

                <div className="space-y-2.5">
                  {lines.map((line, idx) => (
                    <div
                      key={idx}
                      className="grid grid-cols-12 gap-2 rounded-lg border border-slate-200 bg-slate-50/70 p-2.5 items-center"
                    >
                      <input
                        type="text"
                        placeholder="SKU"
                        value={line.sku}
                        onChange={(e) => updateLine(idx, { sku: e.target.value })}
                        className="col-span-3 rounded border border-slate-300 bg-white px-2 py-1.5 text-xs"
                      />
                      <input
                        type="text"
                        placeholder="Description"
                        value={line.description}
                        onChange={(e) =>
                          updateLine(idx, { description: e.target.value })
                        }
                        className="col-span-4 rounded border border-slate-300 bg-white px-2 py-1.5 text-xs"
                      />
                      <input
                        type="number"
                        min={1}
                        value={line.qty}
                        onChange={(e) =>
                          updateLine(idx, { qty: Number(e.target.value) || 0 })
                        }
                        className="col-span-2 rounded border border-slate-300 bg-white px-2 py-1.5 text-xs"
                      />
                      <input
                        type="number"
                        min={0}
                        step="0.01"
                        value={line.unitPrice}
                        onChange={(e) =>
                          updateLine(idx, {
                            unitPrice: Number(e.target.value) || 0,
                          })
                        }
                        className="col-span-2 rounded border border-slate-300 bg-white px-2 py-1.5 text-xs"
                      />
                      <button
                        type="button"
                        disabled={lines.length === 1}
                        onClick={() =>
                          setLines((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="col-span-1 flex justify-center text-slate-400 hover:text-rose-600 disabled:opacity-30"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="border-t border-slate-200 bg-slate-50 px-6 py-4">
              <div className="flex items-center justify-between mb-4">
                <span className="text-xs font-medium text-slate-600">
                  Live Order Total
                </span>
                <span className="text-lg font-bold text-slate-900">
                  {formatCurrency(liveTotal)}
                </span>
              </div>
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => handleSubmitPo("Draft")}
                  className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Save as Draft
                </button>
                <button
                  type="button"
                  onClick={() => handleSubmitPo("Pending Approval")}
                  className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                >
                  Submit for Approval
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
