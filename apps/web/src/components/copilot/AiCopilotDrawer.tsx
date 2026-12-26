"use client";

import React, { useState, useRef, useEffect } from "react";
import { usePathname } from "next/navigation";
import {
  Sparkles,
  X,
  Send,
  StopCircle,
  ThumbsUp,
  ThumbsDown,
  AlertCircle,
  WifiOff,
  FileText,
  RotateCcw,
} from "lucide-react";
import { useErp } from "@/context/ErpContext";
import { apiRequest, isLiveApiToken } from "@/lib/api-client";
import { getModuleFromPath } from "@/lib/rbac";
import { cn } from "@/lib/utils";

interface CopilotMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  sources?: string[];
  feedback?: "up" | "down" | null;
  correctionNote?: string;
}

const MODULE_SUGGESTIONS: Record<string, string[]> = {
  dashboard: [
    "Summarize pending PO approvals over $10k",
    "Highlight cash position & AR/AP aging risks",
  ],
  procurement: [
    "Summarize pending PO approvals over $10k",
    "Which vendors have pending onboarding?",
  ],
  inventory: [
    "Check stock discrepancy for SKU-1042",
    "Which warehouse is nearest capacity?",
  ],
  sales: [
    "List invoices with open balances",
    "Summarize 3-way match status for recent orders",
  ],
  finance: [
    "Check unposted journal entries for Q4",
    "Summarize FY2026 financial period lock status",
  ],
  approvals: [
    "Summarize pending PO approvals over $10k",
    "Check approval limit compliance for my role",
  ],
};

export function AiCopilotDrawer() {
  const {
    copilotOpen,
    setCopilotOpen,
    aiEnabled,
    setAiEnabled,
    aiSimulateError,
    setAiSimulateError,
    accessToken,
    role,
    purchaseOrders,
    approvals,
    stockMovements,
    warehouses,
    invoices,
    journalEntries,
  } = useErp();

  const pathname = usePathname();
  const currentMod = getModuleFromPath(pathname);
  const suggestions =
    MODULE_SUGGESTIONS[currentMod] ?? MODULE_SUGGESTIONS.dashboard;

  const [messages, setMessages] = useState<CopilotMessage[]>([
    {
      id: "welcome",
      role: "assistant",
      content:
        "Hello! I am the EnterpriseX ERP Copilot. Ask me about purchase orders, inventory variances, invoices, or ledger postings.",
      sources: ["ERP-CONTEXT-LIVE"],
    },
  ]);
  const [input, setInput] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noteOpenId, setNoteOpenId] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState("");

  const streamTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      if (streamTimerRef.current) clearInterval(streamTimerRef.current);
      if (abortControllerRef.current) abortControllerRef.current.abort();
    };
  }, []);

  const buildMockAnswer = (promptText: string): { text: string; sources: string[] } => {
    const q = promptText.toLowerCase();

    if (q.includes("10k") || q.includes("po") || q.includes("approval")) {
      const highValuePos = purchaseOrders.filter(
        (po) => po.status === "Pending Approval" && po.totalAmount > 10000
      );
      const pendingAprs = approvals.filter((a) => a.status === "Pending Approval");
      return {
        text: `Found ${highValuePos.length} pending PO(s) over $10,000 (${highValuePos
          .map((p) => `${p.poNumber}: $${p.totalAmount.toLocaleString()}`)
          .join(", ") || "None"}). Total pending approval queue items: ${pendingAprs.length}. Note: Department Manager limit is $25,000; items above require Finance Officer or ERP Administrator sign-off.`,
        sources: highValuePos.length
          ? highValuePos.map((p) => p.poNumber)
          : ["PO-2026-0841", "APPROVAL-QUEUE"],
      };
    }

    if (q.includes("sku-1042") || q.includes("stock") || q.includes("discrepancy")) {
      const skuMoves = stockMovements.filter((s) => s.sku === "SKU-1042");
      return {
        text: `SKU-1042 (CNC Machined Aluminum Chassis) has ${skuMoves.length} recent ledger event(s) in WH-NYC-01: a cycle count adjustment of -4 units (-$580.00 valuation impact) referenced under ADJ-2026-091.`,
        sources: ["SKU-1042", "ADJ-2026-091", "WH-NYC-01"],
      };
    }

    if (q.includes("warehouse") || q.includes("capacity")) {
      const nearCap = warehouses.filter((w) => w.capacityPct >= 85);
      return {
        text: `Warehouse utilization check: ${nearCap
          .map((w) => `${w.code} (${w.name}) is at ${w.capacityPct}% capacity`)
          .join("; ") || "All warehouses are within normal thresholds."}`,
        sources: warehouses.map((w) => w.code),
      };
    }

    if (q.includes("invoice") || q.includes("balance")) {
      const openInv = invoices.filter((i) => i.paidAmount < i.amount);
      return {
        text: `There are ${openInv.length} open invoice(s) with remaining balances: ${openInv
          .map((i) => `${i.invoiceNumber} ($${(i.amount - i.paidAmount).toLocaleString()} due)`)
          .join(", ")}.`,
        sources: openInv.map((i) => i.invoiceNumber),
      };
    }

    const draftJes = journalEntries.filter((j) => j.status === "Draft");
    return {
      text: `Context summary for ${role} in ${currentMod}: ${purchaseOrders.length} POs tracked, ${invoices.length} active invoices, and ${draftJes.length} unposted draft journal entry (${draftJes.map((j) => j.entryNumber).join(", ") || "None"}).`,
      sources: ["ERP-LEDGER-SYNC", ...draftJes.map((j) => j.entryNumber)],
    };
  };

  const streamAnswer = (assistantId: string, fullAnswer: string, sources: string[]) => {
    setMessages((prev) => [
      ...prev,
      { id: assistantId, role: "assistant", content: "", sources, feedback: null },
    ]);

    const words = fullAnswer.split(" ");
    let idx = 0;

    streamTimerRef.current = setInterval(() => {
      idx += 3;
      const chunk = words.slice(0, idx).join(" ");
      setMessages((prev) =>
        prev.map((m) => (m.id === assistantId ? { ...m, content: chunk } : m))
      );
      if (idx >= words.length) {
        if (streamTimerRef.current) clearInterval(streamTimerRef.current);
        streamTimerRef.current = null;
        setIsStreaming(false);
      }
    }, 45);
  };

  const handleSend = (promptOverride?: string) => {
    const text = (promptOverride ?? input).trim();
    if (!text || isStreaming) return;

    setErrorMsg(null);
    const userMsg: CopilotMessage = {
      id: `u-${Date.now()}`,
      role: "user",
      content: text,
    };
    setMessages((prev) => [...prev, userMsg]);
    if (!promptOverride) setInput("");

    if (!aiEnabled) {
      setErrorMsg("AI Copilot is disabled by feature flag. Core ERP workflows remain active.");
      return;
    }

    if (aiSimulateError) {
      setErrorMsg("AI provider connection timed out (simulated). You can retry or continue using the ERP manually.");
      return;
    }

    setIsStreaming(true);
    const assistantId = `a-${Date.now()}`;

    if (isLiveApiToken(accessToken)) {
      const controller = new AbortController();
      abortControllerRef.current = controller;
      const supportedMod = [
        "dashboard",
        "procurement",
        "inventory",
        "sales",
        "finance",
        "approvals",
        "reports",
      ].includes(currentMod)
        ? currentMod
        : "dashboard";

      void apiRequest<{ answer: string; citations: string[] }>(
        "/ai/assist",
        accessToken,
        {
          method: "POST",
          signal: controller.signal,
          body: JSON.stringify({ query: text, module: supportedMod }),
        }
      )
        .then((res) => {
          abortControllerRef.current = null;
          streamAnswer(assistantId, res.answer, res.citations);
        })
        .catch((err) => {
          abortControllerRef.current = null;
          if (err instanceof Error && err.name === "AbortError") {
            setIsStreaming(false);
            return;
          }
          const fallback = buildMockAnswer(text);
          streamAnswer(assistantId, fallback.text, fallback.sources);
        });
      return;
    }

    const { text: fullAnswer, sources } = buildMockAnswer(text);
    streamAnswer(assistantId, fullAnswer, sources);
  };

  const handleCancelStream = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    if (streamTimerRef.current) {
      clearInterval(streamTimerRef.current);
      streamTimerRef.current = null;
    }
    setIsStreaming(false);
  };

  const handleFeedback = (msgId: string, vote: "up" | "down") => {
    setMessages((prev) =>
      prev.map((m) => (m.id === msgId ? { ...m, feedback: vote } : m))
    );
    if (vote === "down") {
      setNoteOpenId(msgId);
    } else {
      setNoteOpenId(null);
    }
  };

  const saveCorrectionNote = (msgId: string) => {
    setMessages((prev) =>
      prev.map((m) =>
        m.id === msgId ? { ...m, correctionNote: noteDraft.trim() } : m
      )
    );
    setNoteDraft("");
    setNoteOpenId(null);
  };

  if (!copilotOpen) return null;

  return (
    <aside
      aria-label="AI ERP Copilot"
      data-testid="ai-copilot-drawer"
      className="fixed inset-y-0 right-0 z-50 flex w-full max-w-md flex-col border-l border-slate-200 bg-white shadow-2xl"
    >
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-200 bg-slate-950 px-4 py-3.5 text-white">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-600">
            <Sparkles className="h-4 w-4 text-white" />
          </div>
          <div>
            <h2 className="text-sm font-semibold">EnterpriseX Copilot</h2>
            <p className="text-[10px] text-slate-400">
              Module: <span className="capitalize text-indigo-300">{currentMod}</span> • Role: {role}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setCopilotOpen(false)}
          aria-label="Close AI Copilot"
          className="rounded-md p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Feature Flag / Degraded Mode Controls (for testing & graceful degradation) */}
      <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-4 py-2 text-[11px] text-slate-600">
        <label className="flex items-center gap-1.5 cursor-pointer">
          <input
            type="checkbox"
            checked={aiEnabled}
            onChange={(e) => {
              setAiEnabled(e.target.checked);
              setErrorMsg(null);
            }}
            className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
          />
          <span>AI Provider Enabled</span>
        </label>
        <label className="flex items-center gap-1.5 cursor-pointer">
          <input
            type="checkbox"
            checked={aiSimulateError}
            onChange={(e) => setAiSimulateError(e.target.checked)}
            className="rounded border-slate-300 text-rose-600 focus:ring-rose-500"
          />
          <span>Simulate Offline/Error</span>
        </label>
      </div>

      {/* Offline Banner */}
      {!aiEnabled && (
        <div
          data-testid="ai-offline-banner"
          className="flex items-start gap-2.5 border-b border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900"
        >
          <WifiOff className="h-4 w-4 shrink-0 text-amber-600 mt-0.5" />
          <div>
            <p className="font-semibold">AI Copilot Offline</p>
            <p className="text-[11px] text-amber-700">
              AI assistance is currently disabled. All Procurement, Inventory, Sales, and Finance workflows remain 100% operational.
            </p>
          </div>
        </div>
      )}

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={cn(
              "flex flex-col",
              msg.role === "user" ? "items-end" : "items-start"
            )}
          >
            <div
              className={cn(
                "max-w-[88%] rounded-xl px-3.5 py-2.5 text-xs leading-relaxed",
                msg.role === "user"
                  ? "bg-indigo-600 text-white"
                  : "border border-slate-200 bg-slate-50 text-slate-800"
              )}
            >
              <p>{msg.content || "..."}</p>

              {/* Source References */}
              {msg.role === "assistant" && msg.sources && msg.sources.length > 0 && (
                <div className="mt-2.5 flex flex-wrap items-center gap-1.5 border-t border-slate-200/80 pt-2">
                  <span className="text-[10px] font-medium text-slate-500">
                    Sources:
                  </span>
                  {msg.sources.map((src) => (
                    <span
                      key={src}
                      className="inline-flex items-center gap-1 rounded bg-white px-1.5 py-0.5 font-mono text-[10px] font-medium text-indigo-700 border border-indigo-100"
                    >
                      <FileText className="h-2.5 w-2.5" />
                      {src}
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Feedback controls */}
            {msg.role === "assistant" && msg.id !== "welcome" && (
              <div className="mt-1.5 flex items-center gap-2 px-1">
                <button
                  type="button"
                  aria-label="Helpful response"
                  onClick={() => handleFeedback(msg.id, "up")}
                  className={cn(
                    "rounded p-1 hover:bg-slate-100",
                    msg.feedback === "up" ? "text-emerald-600" : "text-slate-400"
                  )}
                >
                  <ThumbsUp className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  aria-label="Unhelpful response"
                  onClick={() => handleFeedback(msg.id, "down")}
                  className={cn(
                    "rounded p-1 hover:bg-slate-100",
                    msg.feedback === "down" ? "text-rose-600" : "text-slate-400"
                  )}
                >
                  <ThumbsDown className="h-3.5 w-3.5" />
                </button>
                {msg.correctionNote && (
                  <span className="text-[10px] text-slate-500 italic">
                    Note saved: &ldquo;{msg.correctionNote}&rdquo;
                  </span>
                )}
              </div>
            )}

            {/* Correction note input */}
            {noteOpenId === msg.id && (
              <div className="mt-2 flex w-full max-w-[88%] gap-1.5">
                <input
                  type="text"
                  value={noteDraft}
                  onChange={(e) => setNoteDraft(e.target.value)}
                  placeholder="Add correction note..."
                  className="flex-1 rounded-lg border border-slate-300 px-2.5 py-1 text-xs focus:border-indigo-500 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => saveCorrectionNote(msg.id)}
                  className="rounded-lg bg-slate-900 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-slate-800"
                >
                  Save
                </button>
              </div>
            )}
          </div>
        ))}

        {/* Error banner */}
        {errorMsg && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800"
          >
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-600 mt-0.5" />
            <div className="flex-1">
              <p className="font-medium">{errorMsg}</p>
              <button
                type="button"
                onClick={() => setErrorMsg(null)}
                className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-rose-700 hover:underline"
              >
                <RotateCcw className="h-3 w-3" />
                Dismiss
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Prompt Suggestions */}
      <div className="border-t border-slate-100 bg-slate-50/70 px-4 py-2.5">
        <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
          Suggested for {currentMod}
        </p>
        <div className="flex flex-wrap gap-1.5">
          {suggestions.map((s) => (
            <button
              key={s}
              type="button"
              disabled={!aiEnabled || isStreaming}
              onClick={() => handleSend(s)}
              className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] text-slate-700 hover:border-indigo-300 hover:text-indigo-700 disabled:opacity-50"
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      {/* Input bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleSend();
        }}
        className="flex items-center gap-2 border-t border-slate-200 p-3"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          disabled={!aiEnabled}
          placeholder={
            aiEnabled
              ? "Ask Copilot about POs, stock, invoices..."
              : "AI Copilot is offline"
          }
          className="flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none disabled:opacity-60"
        />
        {isStreaming ? (
          <button
            type="button"
            onClick={handleCancelStream}
            aria-label="Cancel response"
            className="inline-flex h-8 items-center gap-1 rounded-lg bg-rose-600 px-3 text-xs font-medium text-white hover:bg-rose-700"
          >
            <StopCircle className="h-3.5 w-3.5" />
            Stop
          </button>
        ) : (
          <button
            type="submit"
            disabled={!aiEnabled || !input.trim()}
            aria-label="Send prompt"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-40"
          >
            <Send className="h-3.5 w-3.5" />
          </button>
        )}
      </form>
    </aside>
  );
}
