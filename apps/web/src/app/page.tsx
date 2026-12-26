"use client";

import React from "react";
import Link from "next/link";
import {
  ArrowRight,
  Boxes,
  Building2,
  CheckSquare,
  FileSpreadsheet,
  Lock,
  LogIn,
  ShieldCheck,
  ShoppingCart,
  Sparkles,
  TrendingUp,
  UserPlus,
} from "lucide-react";
import { useErp } from "@/context/ErpContext";
import { BrandLogo } from "@/components/ui/BrandLogo";

const MODULES = [
  {
    title: "Procurement & Vendors",
    description:
      "Vendor onboarding, multi-line purchase orders, goods receipt notes, and 3-way invoice matching.",
    icon: ShoppingCart,
    accent: "bg-indigo-50 text-indigo-600",
  },
  {
    title: "Inventory & Warehouses",
    description:
      "Multi-warehouse capacity tracking, atomic stock ledger movements, and real-time valuation.",
    icon: Boxes,
    accent: "bg-emerald-50 text-emerald-600",
  },
  {
    title: "Sales & Order-to-Cash",
    description:
      "Sales order fulfillment, customer invoicing, idempotent payment posting, and AR aging.",
    icon: TrendingUp,
    accent: "bg-sky-50 text-sky-600",
  },
  {
    title: "Finance & General Ledger",
    description:
      "Hierarchical chart of accounts, balanced double-entry journal postings, and period lock controls.",
    icon: FileSpreadsheet,
    accent: "bg-amber-50 text-amber-600",
  },
  {
    title: "Governance & Approvals",
    description:
      "Role-based approval limits, immutable audit trail, and cross-module P2P compensation.",
    icon: CheckSquare,
    accent: "bg-violet-50 text-violet-600",
  },
  {
    title: "AI ERP Copilot",
    description:
      "Tenant- and role-isolated pgvector retrieval with human-in-the-loop approval and offline fallback.",
    icon: Sparkles,
    accent: "bg-rose-50 text-rose-600",
  },
];

export default function HomePage() {
  const { isAuthenticated, authenticatedUser } = useErp();

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Public Top Navigation */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link href="/">
            <BrandLogo size="md" />
          </Link>

          <div className="flex items-center gap-3">
            {isAuthenticated ? (
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 transition-colors shadow-sm"
              >
                Open Workspace ({authenticatedUser?.fullName ?? "Dashboard"})
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            ) : (
              <>
                <Link
                  href="/login"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
                >
                  <LogIn className="h-3.5 w-3.5" />
                  Sign in
                </Link>
                <Link
                  href="/signup"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700 transition-colors shadow-sm"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  Sign up
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <main className="flex-1">
        <section className="border-b border-slate-200 bg-gradient-to-b from-white to-slate-50 py-16 sm:py-24">
          <div className="mx-auto max-w-5xl px-4 sm:px-6 text-center">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700 mb-5">
              <ShieldCheck className="h-3.5 w-3.5" />
              EnterpriseX Overview
            </span>
            <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-5xl">
              Unified Finance, Procurement, Inventory &amp; Sales ERP
            </h1>
            <p className="mx-auto mt-5 max-w-2xl text-sm leading-relaxed text-slate-600 sm:text-base">
              Run transactional purchase-to-pay, order-to-cash, multi-warehouse stock ledgers,
              and double-entry accounting on a single PostgreSQL system of record with
              role-scoped AI assistance.
            </p>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              {isAuthenticated ? (
                <Link
                  href="/dashboard"
                  className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-6 py-3 text-sm font-semibold text-white hover:bg-indigo-700 transition-colors shadow-md shadow-indigo-500/20"
                >
                  Go to Executive Dashboard
                  <ArrowRight className="h-4 w-4" />
                </Link>
              ) : (
                <>
                  <Link
                    href="/login"
                    className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-6 py-3 text-sm font-semibold text-white hover:bg-indigo-700 transition-colors shadow-md shadow-indigo-500/20"
                  >
                    <LogIn className="h-4 w-4" />
                    Sign in to Workspace
                  </Link>
                  <Link
                    href="/signup"
                    className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-6 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
                  >
                    <UserPlus className="h-4 w-4" />
                    Create an Account
                  </Link>
                </>
              )}
            </div>

            <div className="mt-8 inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs text-slate-500">
              <Lock className="h-3.5 w-3.5 text-slate-400" />
              Authentication required to access organization ledgers, orders, and approvals.
            </div>
          </div>
        </section>

        {/* Core Modules Grid */}
        <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
          <div className="mb-8 flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold text-slate-900">Core ERP Modules</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Consistent business transactions across finance, supply chain, and operations.
              </p>
            </div>
            <div className="hidden sm:flex items-center gap-1.5 text-xs text-slate-500">
              <Building2 className="h-4 w-4 text-slate-400" />
              Multi-Entity &amp; RBAC Enforced
            </div>
          </div>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {MODULES.map((mod) => {
              const Icon = mod.icon;
              return (
                <div
                  key={mod.title}
                  className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm hover:border-indigo-200 transition-colors"
                >
                  <div
                    className={`inline-flex h-10 w-10 items-center justify-center rounded-lg ${mod.accent} mb-3.5`}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="text-sm font-semibold text-slate-900">{mod.title}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-500">
                    {mod.description}
                  </p>
                </div>
              );
            })}
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-white py-6 text-center text-xs text-slate-500">
        EnterpriseX ERP • Integrated Finance, Procurement, Inventory &amp; Sales
      </footer>
    </div>
  );
}
