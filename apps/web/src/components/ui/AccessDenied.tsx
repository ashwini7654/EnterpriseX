"use client";

import React from "react";
import Link from "next/link";
import { ShieldAlert, ArrowLeft } from "lucide-react";
import { useErp } from "@/context/ErpContext";
import { ErpModule } from "@/lib/rbac";

export function AccessDenied({ moduleName }: { moduleName: ErpModule | string }) {
  const { role } = useErp();

  return (
    <div
      data-testid="access-denied"
      className="mx-auto mt-10 max-w-lg rounded-2xl border border-amber-200 bg-white p-8 text-center shadow-sm"
    >
      <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-amber-100 text-amber-700">
        <ShieldAlert className="h-6 w-6" />
      </div>
      <h2 className="text-lg font-semibold text-slate-900">
        Role Access Restricted
      </h2>
      <p className="mt-2 text-sm text-slate-600">
        Your active role (<span className="font-semibold text-slate-900">{role}</span>) does not have permission to access the{" "}
        <span className="font-medium capitalize text-slate-800">{moduleName}</span> module.
      </p>
      <p className="mt-1 text-xs text-slate-500">
        Switch roles using the Role Switcher in the top bar or contact an ERP Administrator.
      </p>
      <Link
        href="/dashboard"
        className="mt-6 inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
      >
        <ArrowLeft className="h-4 w-4" />
        Return to Executive Dashboard
      </Link>
    </div>
  );
}
