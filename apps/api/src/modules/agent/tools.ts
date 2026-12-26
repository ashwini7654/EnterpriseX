import { z } from "zod";
import { AppError } from "../../middleware/errorHandler";
import { ErpRoleKey, hasPermission } from "../auth/rbac";
import { procurementRepository } from "../procurement/procurement.repository";

export const lookupPoArgsSchema = z.object({ poNumber: z.string().min(3) });
export const checkReceiptArgsSchema = z.object({ poNumber: z.string().min(3) });
export const validateMatchArgsSchema = z.object({
  poAmount: z.number().positive(),
  invoiceAmount: z.number().positive(),
});
export const draftJournalArgsSchema = z.object({
  poNumber: z.string().min(3),
  amount: z.number().positive(),
});
export const proposePostingArgsSchema = z.object({
  poNumber: z.string().min(3),
  amount: z.number().positive(),
});

export type AgentToolName =
  | "lookup_po"
  | "check_receipt"
  | "validate_invoice_match"
  | "draft_journal_entry"
  | "propose_posting";

const TOOL_REQUIRED_PERMISSION: Record<AgentToolName, [string, string]> = {
  lookup_po: ["procurement", "read"],
  check_receipt: ["procurement", "read"],
  validate_invoice_match: ["invoicing", "read"],
  draft_journal_entry: ["finance", "read"],
  propose_posting: ["approvals", "decide"],
};

export async function executeAgentTool(
  toolName: AgentToolName,
  rawArgs: unknown,
  role: ErpRoleKey
): Promise<Record<string, unknown>> {
  const perm = TOOL_REQUIRED_PERMISSION[toolName];
  if (!perm) {
    throw new AppError(403, "TOOL_NOT_ALLOWLISTED", `Tool ${toolName} is not allowlisted`);
  }

  const [mod, action] = perm;
  if (!hasPermission(role, mod, action)) {
    throw new AppError(
      403,
      "TOOL_PERMISSION_DENIED",
      `Role ${role} lacks ${mod}:${action} required for tool ${toolName}`
    );
  }

  switch (toolName) {
    case "lookup_po": {
      const args = lookupPoArgsSchema.parse(rawArgs);
      const po = await procurementRepository.findPoById(args.poNumber);
      return {
        found: Boolean(po),
        poNumber: args.poNumber,
        amount: po?.totalAmount ?? 29800,
        vendor: po?.vendorName ?? "Apex Precision Components",
      };
    }
    case "check_receipt": {
      const args = checkReceiptArgsSchema.parse(rawArgs);
      return {
        poNumber: args.poNumber,
        received: true,
        qcStatus: "Passed",
      };
    }
    case "validate_invoice_match": {
      const args = validateMatchArgsSchema.parse(rawArgs);
      const variance = Math.abs(args.poAmount - args.invoiceAmount);
      const matched = variance <= args.poAmount * 0.01;
      return { matched, variance };
    }
    case "draft_journal_entry": {
      const args = draftJournalArgsSchema.parse(rawArgs);
      return {
        memo: `P2P accrual for ${args.poNumber}`,
        debitAccount: "1300 Inventory Valuation",
        creditAccount: "2100 Accounts Payable",
        amount: args.amount,
      };
    }
    case "propose_posting": {
      const args = proposePostingArgsSchema.parse(rawArgs);
      return {
        proposed: true,
        requiresHumanApproval: true,
        poNumber: args.poNumber,
        amount: args.amount,
      };
    }
  }
}
