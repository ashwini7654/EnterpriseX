"use client";

import React from "react";
import { cn } from "@/lib/utils";

export function BrandLogo({
  size = "md",
  showText = true,
  dark = false,
  className,
}: {
  size?: "sm" | "md" | "lg";
  showText?: boolean;
  dark?: boolean;
  className?: string;
}) {
  const dim = size === "sm" ? 28 : size === "lg" ? 44 : 34;

  return (
    <div className={cn("inline-flex items-center gap-2.5", className)}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/enterprisex-logo.jpg"
        alt="EnterpriseX Logo"
        width={dim}
        height={dim}
        className="shrink-0 rounded-lg object-cover shadow-sm"
      />
      {showText && (
        <span
          className={cn(
            "font-bold tracking-tight",
            size === "lg" ? "text-xl" : size === "sm" ? "text-sm" : "text-base",
            dark ? "text-white" : "text-slate-900"
          )}
        >
          Enterprise<span className="text-indigo-500">X</span>
        </span>
      )}
    </div>
  );
}
