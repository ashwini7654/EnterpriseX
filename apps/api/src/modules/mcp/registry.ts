import { z, ZodSchema } from "zod";

export type McpToolMode = "read" | "write";

export interface McpToolDefinition {
  name: string;
  description: string;
  mode: McpToolMode;
  requiredScope: { module: string; action: string };
  timeoutMs: number;
  jsonSchema: Record<string, unknown>;
  inputSchema: ZodSchema;
  outputSchema: ZodSchema;
  errorContract: string[];
}

export const MCP_TOOL_REGISTRY: Record<string, McpToolDefinition> = {
  erp_get_vendor: {
    name: "erp_get_vendor",
    description: "Look up an approved or pending vendor by ID or code.",
    mode: "read",
    requiredScope: { module: "procurement", action: "read" },
    timeoutMs: 2000,
    jsonSchema: {
      type: "object",
      properties: { vendorQuery: { type: "string", minLength: 2 } },
      required: ["vendorQuery"],
    },
    inputSchema: z.object({ vendorQuery: z.string().min(2) }),
    outputSchema: z.object({
      found: z.boolean(),
      vendor: z.record(z.unknown()).nullable(),
    }),
    errorContract: ["TOOL_VALIDATION_ERROR", "FORBIDDEN", "TOOL_TIMEOUT"],
  },

  erp_get_po_status: {
    name: "erp_get_po_status",
    description: "Retrieve current status and line total of a Purchase Order.",
    mode: "read",
    requiredScope: { module: "procurement", action: "read" },
    timeoutMs: 2000,
    jsonSchema: {
      type: "object",
      properties: { poNumber: { type: "string", minLength: 3 } },
      required: ["poNumber"],
    },
    inputSchema: z.object({ poNumber: z.string().min(3) }),
    outputSchema: z.object({
      poNumber: z.string(),
      status: z.string(),
      totalAmount: z.number(),
    }),
    errorContract: ["TOOL_VALIDATION_ERROR", "PO_NOT_FOUND", "FORBIDDEN"],
  },

  erp_check_stock: {
    name: "erp_check_stock",
    description: "Check recent stock ledger movements for a given SKU.",
    mode: "read",
    requiredScope: { module: "inventory", action: "read" },
    timeoutMs: 2000,
    jsonSchema: {
      type: "object",
      properties: { sku: { type: "string", minLength: 2 } },
      required: ["sku"],
    },
    inputSchema: z.object({ sku: z.string().min(2) }),
    outputSchema: z.object({
      sku: z.string(),
      movementCount: z.number().int().nonnegative(),
      movements: z.array(z.record(z.unknown())),
    }),
    errorContract: ["TOOL_VALIDATION_ERROR", "FORBIDDEN"],
  },

  erp_send_vendor_email: {
    name: "erp_send_vendor_email",
    description: "Send a PO/dispatch notification email to an approved vendor.",
    mode: "write",
    requiredScope: { module: "procurement", action: "write" },
    timeoutMs: 3000,
    jsonSchema: {
      type: "object",
      properties: {
        to: { type: "string", format: "email" },
        subject: { type: "string", minLength: 2 },
        body: { type: "string", minLength: 2 },
      },
      required: ["to", "subject", "body"],
    },
    inputSchema: z.object({
      to: z.string().email(),
      subject: z.string().min(2),
      body: z.string().min(2),
    }),
    outputSchema: z.object({
      deliveryId: z.string(),
      status: z.string(),
      compensatingNote: z.string(),
    }),
    errorContract: [
      "APPROVAL_TOKEN_REQUIRED",
      "IDEMPOTENCY_KEY_REQUIRED",
      "TOOL_VALIDATION_ERROR",
      "FORBIDDEN",
    ],
  },

  erp_export_journals: {
    name: "erp_export_journals",
    description: "Export posted general ledger journal entries in CSV or JSON format.",
    mode: "write",
    requiredScope: { module: "finance", action: "read" },
    timeoutMs: 3000,
    jsonSchema: {
      type: "object",
      properties: {
        format: { type: "string", enum: ["json", "csv"] },
      },
      required: ["format"],
    },
    inputSchema: z.object({
      format: z.enum(["json", "csv"]),
    }),
    outputSchema: z.object({
      format: z.enum(["json", "csv"]),
      content: z.string(),
      compensatingNote: z.string(),
    }),
    errorContract: ["APPROVAL_TOKEN_REQUIRED", "IDEMPOTENCY_KEY_REQUIRED", "FORBIDDEN"],
  },
};
