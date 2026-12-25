"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Building2,
  ShoppingCart,
  PackageCheck,
  Boxes,
  Warehouse,
  TrendingUp,
  FileText,
  CreditCard,
  BookOpen,
  FileSpreadsheet,
  CalendarClock,
  CheckSquare,
  BarChart3,
  History,
  Settings,
  ChevronLeft,
  ChevronRight,
  Lock,
  Layers,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useErp } from "@/context/ErpContext";
import { ErpModule } from "@/lib/rbac";

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  module: ErpModule;
}

interface NavGroup {
  title: string;
  items: NavItem[];
}

export const NAV_GROUPS: NavGroup[] = [
  {
    title: "Executive Overview",
    items: [
      { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard, module: "dashboard" },
    ],
  },
  {
    title: "Procurement",
    items: [
      { label: "Vendors", href: "/procurement/vendors", icon: Building2, module: "procurement" },
      { label: "Purchase Orders", href: "/procurement/purchase-orders", icon: ShoppingCart, module: "procurement" },
      { label: "Goods Receipts", href: "/procurement/goods-receipts", icon: PackageCheck, module: "procurement" },
    ],
  },
  {
    title: "Inventory",
    items: [
      { label: "Stock Ledger", href: "/inventory/stock-ledger", icon: Boxes, module: "inventory" },
      { label: "Warehouses", href: "/inventory/warehouses", icon: Warehouse, module: "inventory" },
    ],
  },
  {
    title: "Sales",
    items: [
      { label: "Sales Orders", href: "/sales/orders", icon: TrendingUp, module: "sales" },
      { label: "Invoices", href: "/sales/invoices", icon: FileText, module: "sales" },
      { label: "Payments", href: "/sales/payments", icon: CreditCard, module: "sales" },
    ],
  },
  {
    title: "Finance",
    items: [
      { label: "Chart of Accounts", href: "/finance/chart-of-accounts", icon: BookOpen, module: "finance" },
      { label: "Journal Entries", href: "/finance/journal-entries", icon: FileSpreadsheet, module: "finance" },
      { label: "Periods", href: "/finance/periods", icon: CalendarClock, module: "finance" },
    ],
  },
  {
    title: "Governance",
    items: [
      { label: "Approvals", href: "/approvals", icon: CheckSquare, module: "approvals" },
      { label: "Reports", href: "/reports", icon: BarChart3, module: "reports" },
      { label: "Audit Trail", href: "/audit-trail", icon: History, module: "audit-trail" },
      { label: "Settings", href: "/settings", icon: Settings, module: "settings" },
    ],
  },
];

export function Sidebar({
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
}: {
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}) {
  const pathname = usePathname();
  const { canAccess, approvals } = useErp();
  const pendingApprovalsCount = approvals.filter(
    (a) => a.status === "Pending Approval"
  ).length;

  const sidebarContent = (
    <div className="flex h-full flex-col bg-slate-950 text-slate-300 border-r border-slate-800/80">
      {/* Brand header */}
      <div className="flex h-16 items-center justify-between px-4 border-b border-slate-800/80">
        <Link
          href="/dashboard"
          className="flex items-center gap-2.5 overflow-hidden"
          onClick={onCloseMobile}
        >
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-600 text-white shadow-sm shadow-indigo-500/30">
            <Layers className="h-4 w-4" />
          </div>
          {!collapsed && (
            <div className="flex flex-col leading-tight">
              <span className="text-sm font-bold tracking-tight text-white">
                EnterpriseX
              </span>
              <span className="text-[10px] font-medium uppercase tracking-wider text-indigo-400">
                ERP Suite
              </span>
            </div>
          )}
        </Link>

        <button
          type="button"
          onClick={onToggleCollapse}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          className="hidden lg:inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-400 hover:bg-slate-800 hover:text-white transition-colors"
        >
          {collapsed ? (
            <ChevronRight className="h-4 w-4" />
          ) : (
            <ChevronLeft className="h-4 w-4" />
          )}
        </button>

        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation"
          className="lg:hidden inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-400 hover:bg-slate-800 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Navigation */}
      <nav
        aria-label="Main ERP Navigation"
        className="flex-1 overflow-y-auto px-3 py-4 space-y-5"
      >
        {NAV_GROUPS.map((group) => (
          <div key={group.title}>
            {!collapsed && (
              <div className="mb-1.5 px-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                {group.title}
              </div>
            )}
            <ul className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const isActive =
                  pathname === item.href ||
                  (item.href !== "/dashboard" && pathname.startsWith(item.href));
                const allowed = canAccess(item.module);

                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={onCloseMobile}
                      title={
                        collapsed
                          ? `${item.label}${!allowed ? " (Restricted)" : ""}`
                          : undefined
                      }
                      className={cn(
                        "group flex items-center justify-between rounded-lg px-2.5 py-2 text-xs font-medium transition-colors",
                        isActive
                          ? "bg-indigo-600/20 text-white border border-indigo-500/30"
                          : allowed
                          ? "text-slate-300 hover:bg-slate-900 hover:text-white"
                          : "text-slate-500 hover:bg-slate-900/60 hover:text-slate-400"
                      )}
                    >
                      <span className="flex items-center gap-2.5 truncate">
                        <Icon
                          className={cn(
                            "h-4 w-4 shrink-0",
                            isActive
                              ? "text-indigo-400"
                              : allowed
                              ? "text-slate-400 group-hover:text-slate-200"
                              : "text-slate-600"
                          )}
                        />
                        {!collapsed && <span className="truncate">{item.label}</span>}
                      </span>

                      {!collapsed && !allowed && (
                        <Lock
                          className="h-3 w-3 shrink-0 text-slate-600"
                          aria-label="Restricted for current role"
                        />
                      )}

                      {!collapsed &&
                        allowed &&
                        item.href === "/approvals" &&
                        pendingApprovalsCount > 0 && (
                          <span className="ml-auto inline-flex h-4 min-w-[18px] items-center justify-center rounded-full bg-amber-500/20 px-1.5 text-[10px] font-semibold text-amber-300">
                            {pendingApprovalsCount}
                          </span>
                        )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      {/* Footer status */}
      {!collapsed && (
        <div className="border-t border-slate-800/80 p-3">
          <div className="rounded-lg bg-slate-900/80 px-3 py-2 text-[11px] text-slate-400">
            <div className="flex items-center justify-between">
              <span className="font-medium text-slate-200">Ledger Sync</span>
              <span className="inline-flex items-center gap-1 text-emerald-400">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                Live
              </span>
            </div>
            <p className="mt-0.5 text-[10px] text-slate-500">
              FY2026 Q4 • Double-Entry Ready
            </p>
          </div>
        </div>
      )}
    </div>
  );

  return (
    <>
      {/* Desktop sidebar */}
      <aside
        className={cn(
          "hidden lg:block shrink-0 transition-all duration-200",
          collapsed ? "w-[68px]" : "w-64"
        )}
      >
        {sidebarContent}
      </aside>

      {/* Mobile overlay drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
            onClick={onCloseMobile}
          />
          <div className="relative z-10 w-64 max-w-[80vw]">{sidebarContent}</div>
        </div>
      )}
    </>
  );
}
