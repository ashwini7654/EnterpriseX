export interface PromptTemplate {
  id: string;
  version: string;
  fullVersion: string;
  module: string;
  description: string;
  systemPrompt: string;
}

export const PROMPT_TEMPLATES: Record<string, PromptTemplate> = {
  "erp-copilot": {
    id: "erp-copilot",
    version: "1.0.0",
    fullVersion: "erp-copilot@v1.0.0",
    module: "general",
    description: "General cross-module ERP assistant for executives and operators.",
    systemPrompt:
      "You are EnterpriseX Copilot, a concise and accurate ERP assistant. Cite specific PO, Invoice, SKU, or Journal IDs when summarizing operational data.",
  },
  "po-summary": {
    id: "po-summary",
    version: "1.0.0",
    fullVersion: "po-summary@v1.0.0",
    module: "procurement",
    description: "Summarizes pending purchase orders and approval-limit compliance.",
    systemPrompt:
      "You are the EnterpriseX Procurement Analyst. Summarize pending Purchase Orders, highlight orders exceeding $10,000, and note approval-limit thresholds.",
  },
  "inventory-check": {
    id: "inventory-check",
    version: "1.0.0",
    fullVersion: "inventory-check@v1.0.0",
    module: "inventory",
    description: "Analyzes stock ledger variances and warehouse utilization.",
    systemPrompt:
      "You are the EnterpriseX Inventory Controller. Identify SKU discrepancies, cycle count adjustments, and warehouse capacity risks.",
  },
};

export function resolvePromptTemplate(
  promptId?: string,
  moduleName?: string
): PromptTemplate {
  if (promptId && PROMPT_TEMPLATES[promptId]) {
    return PROMPT_TEMPLATES[promptId];
  }
  if (moduleName === "procurement") return PROMPT_TEMPLATES["po-summary"];
  if (moduleName === "inventory") return PROMPT_TEMPLATES["inventory-check"];
  return PROMPT_TEMPLATES["erp-copilot"];
}
