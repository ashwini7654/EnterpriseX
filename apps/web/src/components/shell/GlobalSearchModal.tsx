"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Search, X, ArrowRight } from "lucide-react";
import { useErp } from "@/context/ErpContext";
import { formatCurrency } from "@/lib/utils";

export function GlobalSearchModal() {
  const {
    globalSearchOpen,
    setGlobalSearchOpen,
    purchaseOrders,
    vendors,
    invoices,
    stockMovements,
  } = useErp();
  const [query, setQuery] = useState("");
  const router = useRouter();

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setGlobalSearchOpen(!globalSearchOpen);
      }
      if (e.key === "Escape" && globalSearchOpen) {
        setGlobalSearchOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [globalSearchOpen, setGlobalSearchOpen]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const items: { label: string; sub: string; href: string; badge: string }[] = [];

    purchaseOrders.forEach((po) => {
      if (!q || po.poNumber.toLowerCase().includes(q) || po.vendorName.toLowerCase().includes(q)) {
        items.push({
          label: po.poNumber,
          sub: `${po.vendorName} • ${formatCurrency(po.totalAmount)}`,
          href: "/procurement/purchase-orders",
          badge: "PO",
        });
      }
    });

    vendors.forEach((v) => {
      if (!q || v.name.toLowerCase().includes(q) || v.code.toLowerCase().includes(q)) {
        items.push({
          label: v.name,
          sub: `${v.code} • ${v.category}`,
          href: "/procurement/vendors",
          badge: "Vendor",
        });
      }
    });

    invoices.forEach((inv) => {
      if (!q || inv.invoiceNumber.toLowerCase().includes(q) || inv.customer.toLowerCase().includes(q)) {
        items.push({
          label: inv.invoiceNumber,
          sub: `${inv.customer} • ${formatCurrency(inv.amount)}`,
          href: "/sales/invoices",
          badge: "Invoice",
        });
      }
    });

    stockMovements.forEach((sm) => {
      if (!q || sm.sku.toLowerCase().includes(q) || sm.itemName.toLowerCase().includes(q)) {
        items.push({
          label: `${sm.sku} — ${sm.itemName}`,
          sub: `${sm.warehouse} • ${sm.type} (${sm.qtyDelta > 0 ? "+" : ""}${sm.qtyDelta})`,
          href: "/inventory/stock-ledger",
          badge: "SKU",
        });
      }
    });

    return items.slice(0, 8);
  }, [query, purchaseOrders, vendors, invoices, stockMovements]);

  if (!globalSearchOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/50 pt-20 px-4 backdrop-blur-xs">
      <div className="w-full max-w-xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center gap-3 border-b border-slate-200 px-4 py-3">
          <Search className="h-4 w-4 text-slate-400" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search Purchase Orders, Vendors, Invoices, SKUs..."
            className="flex-1 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
          />
          <button
            type="button"
            onClick={() => setGlobalSearchOpen(false)}
            className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="max-h-80 overflow-y-auto p-2">
          {results.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-500">
              No matching ERP records found.
            </p>
          ) : (
            <ul className="space-y-1">
              {results.map((item, idx) => (
                <li key={`${item.badge}-${idx}`}>
                  <button
                    type="button"
                    onClick={() => {
                      router.push(item.href);
                      setGlobalSearchOpen(false);
                    }}
                    className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left hover:bg-slate-50"
                  >
                    <div>
                      <p className="text-xs font-semibold text-slate-900">
                        {item.label}
                      </p>
                      <p className="text-[11px] text-slate-500">{item.sub}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600">
                        {item.badge}
                      </span>
                      <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
