"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Search,
  Bell,
  Sparkles,
  Building,
  Shield,
  Menu,
  LogOut,
  Check,
  ChevronDown,
  LogIn,
  UserPlus,
} from "lucide-react";
import { useErp } from "@/context/ErpContext";
import { ORG_CONTEXTS } from "@/lib/mock-data";
import { cn } from "@/lib/utils";

export function TopHeader({ onOpenMobileMenu }: { onOpenMobileMenu: () => void }) {
  const {
    role,
    authenticatedUser,
    isAuthenticated,
    logout,
    orgContext,
    setOrgContext,
    copilotOpen,
    setCopilotOpen,
    aiEnabled,
    setGlobalSearchOpen,
    notifications,
    markAllNotificationsRead,
  } = useErp();

  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const unreadCount = notifications.filter((n) => n.unread).length;

  const displayName = authenticatedUser?.fullName ?? "Guest";
  const displayEmail = authenticatedUser?.email ?? "";
  const initials = displayName
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-slate-200 bg-white/95 px-4 backdrop-blur-sm sm:px-6">
      {/* Left: Mobile menu + Brand + Global Search */}
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 lg:hidden"
        >
          <Menu className="h-4 w-4" />
        </button>

        <Link
          href="/"
          className="text-sm font-bold tracking-tight text-slate-900 lg:hidden"
        >
          EnterpriseX
        </Link>

        <button
          type="button"
          onClick={() => setGlobalSearchOpen(true)}
          className="flex items-center gap-2.5 rounded-lg border border-slate-200 bg-slate-50/80 px-3 py-1.5 text-xs text-slate-500 hover:border-slate-300 hover:bg-slate-100/70 transition-colors sm:w-64"
        >
          <Search className="h-3.5 w-3.5 text-slate-400" />
          <span className="truncate">Search POs, SKUs, invoices...</span>
          <kbd className="ml-auto hidden rounded border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[10px] text-slate-400 sm:inline-block">
            Ctrl K
          </kbd>
        </button>
      </div>

      {/* Right: Org/Warehouse Selector, Auth Controls / Profile, Notifications, AI Copilot */}
      <div className="flex items-center gap-2 sm:gap-3">
        <div className="hidden xl:flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5">
          <Building className="h-3.5 w-3.5 text-slate-500 shrink-0" />
          <select
            aria-label="Organization and Warehouse"
            value={orgContext.id}
            onChange={(e) => {
              const found = ORG_CONTEXTS.find((o) => o.id === e.target.value);
              if (found) setOrgContext(found);
            }}
            className="bg-transparent text-xs font-medium text-slate-700 focus:outline-none cursor-pointer"
          >
            {ORG_CONTEXTS.map((o) => (
              <option key={o.id} value={o.id}>
                {o.branch} • {o.warehouse}
              </option>
            ))}
          </select>
        </div>

        {/* Notifications Bell */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setNotifOpen((v) => !v)}
            aria-label="Notifications"
            className="relative inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
          >
            <Bell className="h-4 w-4" />
            {unreadCount > 0 && (
              <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-rose-500 ring-2 ring-white" />
            )}
          </button>

          {notifOpen && (
            <div className="absolute right-0 mt-2 w-80 rounded-xl border border-slate-200 bg-white p-3 shadow-lg z-40">
              <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                <span className="text-xs font-semibold text-slate-900">
                  Notifications ({unreadCount} unread)
                </span>
                <button
                  type="button"
                  onClick={markAllNotificationsRead}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-indigo-600 hover:text-indigo-700"
                >
                  <Check className="h-3 w-3" />
                  Mark all read
                </button>
              </div>
              <ul className="mt-2 space-y-2 max-h-60 overflow-y-auto">
                {notifications.map((n) => (
                  <li
                    key={n.id}
                    className={cn(
                      "rounded-lg p-2 text-xs",
                      n.unread ? "bg-indigo-50/60" : "bg-slate-50/60"
                    )}
                  >
                    <p className="font-medium text-slate-800">{n.title}</p>
                    <span className="text-[11px] text-slate-500">{n.time}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {/* AI Copilot Toggle */}
        <button
          type="button"
          onClick={() => setCopilotOpen(!copilotOpen)}
          aria-label="Toggle AI Copilot"
          className={cn(
            "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all",
            copilotOpen
              ? "bg-indigo-600 text-white shadow-sm"
              : aiEnabled
              ? "border border-indigo-200 bg-white text-indigo-700 hover:bg-indigo-50"
              : "border border-slate-200 bg-slate-100 text-slate-600 hover:bg-slate-200"
          )}
        >
          <Sparkles className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">
            {aiEnabled ? "AI Copilot" : "AI Offline"}
          </span>
        </button>

        {/* Auth state: Sign in / Sign up OR Authenticated User Profile + Logout */}
        {!isAuthenticated ? (
          <div className="flex items-center gap-2">
            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
            >
              <LogIn className="h-3.5 w-3.5" />
              Sign in
            </Link>
            <Link
              href="/signup"
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 transition-colors"
            >
              <UserPlus className="h-3.5 w-3.5" />
              Sign up
            </Link>
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <div
              data-testid="active-role-badge"
              className="hidden sm:flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50/70 px-2.5 py-1.5 text-xs font-semibold text-indigo-900"
            >
              <Shield className="h-3.5 w-3.5 text-indigo-600 shrink-0" />
              <span>{role}</span>
            </div>

            <div className="relative">
              <button
                type="button"
                onClick={() => setProfileOpen((v) => !v)}
                aria-label="User profile menu"
                className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 hover:bg-slate-50 transition-colors"
              >
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-slate-900 text-[10px] font-bold text-white">
                  {initials}
                </span>
                <span className="hidden md:block text-left leading-tight">
                  <span className="block text-xs font-semibold text-slate-900">
                    {displayName}
                  </span>
                </span>
                <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
              </button>

              {profileOpen && (
                <div className="absolute right-0 mt-2 w-64 rounded-xl border border-slate-200 bg-white p-3 shadow-lg z-40">
                  <div className="pb-2.5 border-b border-slate-100">
                    <p className="text-xs font-bold text-slate-900">{displayName}</p>
                    <p className="text-[11px] text-slate-500 truncate">{displayEmail}</p>
                    <span className="mt-1.5 inline-flex items-center rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold text-indigo-700">
                      {role}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      void logout();
                    }}
                    className="mt-2 flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 transition-colors"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    Logout
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </header>
  );
}
