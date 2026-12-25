"use client";

import React, { useMemo, useState } from "react";
import { z } from "zod";
import { Plus, Search, X, Building2, Star } from "lucide-react";
import { useErp } from "@/context/ErpContext";
import { AccessDenied } from "@/components/ui/AccessDenied";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { EmptyState, PaginationBar } from "@/components/ui/DataTableStates";
import { formatCurrency } from "@/lib/utils";

const vendorSchema = z.object({
  name: z.string().min(2, "Vendor name must be at least 2 characters."),
  category: z.string().min(2, "Category is required."),
  email: z.string().email("Enter a valid billing email address."),
  paymentTerms: z.enum(["Net 15", "Net 30", "Net 45", "Net 60"]),
  country: z.string().min(2, "Country is required."),
});

export default function VendorsPage() {
  const { vendors, addVendor, canAccess, canAct } = useErp();

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("All");
  const [page, setPage] = useState(1);
  const pageSize = 5;

  const [modalOpen, setModalOpen] = useState(false);
  const [name, setName] = useState("");
  const [category, setCategory] = useState("");
  const [email, setEmail] = useState("");
  const [paymentTerms, setPaymentTerms] = useState<"Net 15" | "Net 30" | "Net 45" | "Net 60">("Net 30");
  const [country, setCountry] = useState("United States");
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return vendors.filter((v) => {
      const matchesSearch =
        !q ||
        v.name.toLowerCase().includes(q) ||
        v.code.toLowerCase().includes(q) ||
        v.category.toLowerCase().includes(q);
      const matchesStatus = statusFilter === "All" || v.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [vendors, search, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const paged = filtered.slice((page - 1) * pageSize, page * pageSize);

  if (!canAccess("procurement")) {
    return <AccessDenied moduleName="procurement" />;
  }

  const handleCreateVendor = (e: React.FormEvent) => {
    e.preventDefault();
    const result = vendorSchema.safeParse({
      name,
      category,
      email,
      paymentTerms,
      country,
    });

    if (!result.success) {
      const flat = result.error.flatten().fieldErrors;
      setFormErrors({
        name: flat.name?.[0] ?? "",
        category: flat.category?.[0] ?? "",
        email: flat.email?.[0] ?? "",
        country: flat.country?.[0] ?? "",
      });
      return;
    }

    addVendor({
      ...result.data,
      status: "Pending Approval",
    });

    setName("");
    setCategory("");
    setEmail("");
    setCountry("United States");
    setFormErrors({});
    setModalOpen(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 flex items-center gap-2">
            <Building2 className="h-5 w-5 text-indigo-600" />
            Vendors Directory
          </h1>
          <p className="text-xs text-slate-500">
            Approved suppliers, payment terms, and YTD procurement spend.
          </p>
        </div>

        <button
          type="button"
          disabled={!canAct("create_vendor")}
          onClick={() => setModalOpen(true)}
          title={
            canAct("create_vendor")
              ? "Add a new vendor"
              : "Restricted for current role"
          }
          className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Plus className="h-3.5 w-3.5" />
          New Vendor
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
            placeholder="Search by vendor name, code, category..."
            className="w-full rounded-lg border border-slate-200 bg-slate-50 pl-8 pr-3 py-1.5 text-xs text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-2">
          {["All", "Approved", "Pending Approval", "Draft"].map((st) => (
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
          ))}
        </div>
      </div>

      {/* Table */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
        {paged.length === 0 ? (
          <EmptyState
            title="No vendors match your filters"
            description="Try clearing the search query or switching the status filter."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] tracking-wider">
                <tr>
                  <th className="px-5 py-3 font-semibold">Code</th>
                  <th className="px-5 py-3 font-semibold">Vendor</th>
                  <th className="px-5 py-3 font-semibold">Category</th>
                  <th className="px-5 py-3 font-semibold">Terms</th>
                  <th className="px-5 py-3 font-semibold">Spend YTD</th>
                  <th className="px-5 py-3 font-semibold">Rating</th>
                  <th className="px-5 py-3 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {paged.map((v) => (
                  <tr key={v.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3.5 font-mono font-medium text-indigo-700">
                      {v.code}
                    </td>
                    <td className="px-5 py-3.5">
                      <p className="font-semibold text-slate-900">{v.name}</p>
                      <p className="text-[11px] text-slate-500">{v.email}</p>
                    </td>
                    <td className="px-5 py-3.5 text-slate-600">{v.category}</td>
                    <td className="px-5 py-3.5 text-slate-700 font-medium">
                      {v.paymentTerms}
                    </td>
                    <td className="px-5 py-3.5 font-semibold text-slate-900">
                      {formatCurrency(v.spendYtd)}
                    </td>
                    <td className="px-5 py-3.5">
                      <span className="inline-flex items-center gap-1 text-amber-600 font-medium">
                        <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                        {v.rating.toFixed(1)}
                      </span>
                    </td>
                    <td className="px-5 py-3.5">
                      <StatusBadge status={v.status} />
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

      {/* Create Vendor Modal */}
      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Create Vendor"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="text-base font-bold text-slate-900">
                Onboard New Vendor
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close modal"
                className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleCreateVendor} className="mt-4 space-y-3.5" noValidate>
              <div>
                <label htmlFor="vendor-name" className="block text-xs font-semibold text-slate-700 mb-1">
                  Vendor Legal Name
                </label>
                <input
                  id="vendor-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., Horizon Precision Alloys"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none"
                />
                {formErrors.name && (
                  <p className="mt-1 text-[11px] text-rose-600">{formErrors.name}</p>
                )}
              </div>

              <div>
                <label htmlFor="vendor-category" className="block text-xs font-semibold text-slate-700 mb-1">
                  Category
                </label>
                <input
                  id="vendor-category"
                  type="text"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  placeholder="e.g., Hardware & Assemblies"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none"
                />
                {formErrors.category && (
                  <p className="mt-1 text-[11px] text-rose-600">{formErrors.category}</p>
                )}
              </div>

              <div>
                <label htmlFor="vendor-email" className="block text-xs font-semibold text-slate-700 mb-1">
                  Billing Email
                </label>
                <input
                  id="vendor-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="billing@supplier.com"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none"
                />
                {formErrors.email && (
                  <p className="mt-1 text-[11px] text-rose-600">{formErrors.email}</p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="vendor-terms" className="block text-xs font-semibold text-slate-700 mb-1">
                    Payment Terms
                  </label>
                  <select
                    id="vendor-terms"
                    value={paymentTerms}
                    onChange={(e) =>
                      setPaymentTerms(e.target.value as "Net 15" | "Net 30" | "Net 45" | "Net 60")
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none"
                  >
                    <option value="Net 15">Net 15</option>
                    <option value="Net 30">Net 30</option>
                    <option value="Net 45">Net 45</option>
                    <option value="Net 60">Net 60</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="vendor-country" className="block text-xs font-semibold text-slate-700 mb-1">
                    Country
                  </label>
                  <input
                    id="vendor-country"
                    type="text"
                    value={country}
                    onChange={(e) => setCountry(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none"
                  />
                  {formErrors.country && (
                    <p className="mt-1 text-[11px] text-rose-600">{formErrors.country}</p>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                >
                  Submit Vendor
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
