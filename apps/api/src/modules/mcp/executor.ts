import { AppError } from "../../middleware/errorHandler";
import { securityAuditService } from "../auth/audit.service";
import { ErpRoleKey, hasPermission } from "../auth/rbac";
import { inventoryRepository } from "../inventory/inventory.repository";
import { procurementRepository } from "../procurement/procurement.repository";
import { accountingIo } from "../integrations/accountingIo";
import { emailAdapter } from "../integrations/email";
import { MCP_TOOL_REGISTRY } from "./registry";

export interface ExecuteMcpRequest {
  toolName: string;
  arguments: Record<string, unknown>;
  approvalToken?: string;
  idempotencyKey?: string;
}

export interface ExecuteMcpActor {
  actorId: string;
  role: ErpRoleKey;
  tenantId: string;
  requestId: string;
}

export class McpToolExecutor {
  private idempotentResults = new Map<string, Record<string, unknown>>();

  async execute(
    req: ExecuteMcpRequest,
    actor: ExecuteMcpActor
  ): Promise<{ deduplicated: boolean; result: Record<string, unknown> }> {
    // 1. Strict allowlist check (blocks arbitrary URLs, SQL, shell, or unknown tools)
    const tool = MCP_TOOL_REGISTRY[req.toolName];
    if (!tool) {
      throw new AppError(
        403,
        "MCP_TOOL_NOT_ALLOWLISTED",
        `Tool '${req.toolName}' is not in the EnterpriseX MCP allowlist`
      );
    }

    // 2. RBAC scope check
    if (!hasPermission(actor.role, tool.requiredScope.module, tool.requiredScope.action)) {
      securityAuditService.record({
        requestId: actor.requestId,
        actorId: actor.actorId,
        actorRole: actor.role,
        tenantId: actor.tenantId,
        eventType: "AUTHZ_DENIED",
        resource: `mcp:${tool.name}`,
        outcome: "403_FORBIDDEN",
        reason: `Role ${actor.role} lacks ${tool.requiredScope.module}:${tool.requiredScope.action}`,
      });
      throw new AppError(
        403,
        "FORBIDDEN",
        `Role ${actor.role} is not permitted to invoke ${tool.name}`
      );
    }

    // 3. Write-mode safeguards: approvalToken + idempotencyKey
    if (tool.mode === "write") {
      if (!req.approvalToken || req.approvalToken.trim().length < 6) {
        throw new AppError(
          428,
          "APPROVAL_TOKEN_REQUIRED",
          `Write tool '${tool.name}' requires an explicit approvalToken`
        );
      }
      if (!req.idempotencyKey || req.idempotencyKey.trim().length < 4) {
        throw new AppError(
          400,
          "IDEMPOTENCY_KEY_REQUIRED",
          `Write tool '${tool.name}' requires an idempotencyKey`
        );
      }

      const replayKey = `${actor.tenantId}::${tool.name}::${req.idempotencyKey}`;
      const cached = this.idempotentResults.get(replayKey);
      if (cached) {
        return { deduplicated: true, result: cached };
      }
    }

    // 4. Input Zod validation
    const parsedArgs = tool.inputSchema.safeParse(req.arguments);
    if (!parsedArgs.success) {
      throw new AppError(
        400,
        "TOOL_VALIDATION_ERROR",
        `Invalid arguments for tool '${tool.name}'`,
        parsedArgs.error.flatten().fieldErrors
      );
    }

    // 5. Execute with timeout guard
    const rawOutput = await Promise.race([
      this.runTool(tool.name, parsedArgs.data as Record<string, unknown>),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new AppError(504, "TOOL_TIMEOUT", `Tool ${tool.name} timed out`)), tool.timeoutMs)
      ),
    ]);

    // 6. Validate output against tool contract
    const validatedOutput = tool.outputSchema.parse(rawOutput) as Record<string, unknown>;

    if (tool.mode === "write" && req.idempotencyKey) {
      const replayKey = `${actor.tenantId}::${tool.name}::${req.idempotencyKey}`;
      this.idempotentResults.set(replayKey, validatedOutput);
      securityAuditService.record({
        requestId: actor.requestId,
        actorId: actor.actorId,
        actorRole: actor.role,
        tenantId: actor.tenantId,
        eventType: "AI_HITL_CONFIRMED",
        resource: `mcp:${tool.name}`,
        outcome: "EXECUTED",
        reason: `Executed write tool ${tool.name} (idempotencyKey=${req.idempotencyKey})`,
      });
    }

    return { deduplicated: false, result: validatedOutput };
  }

  private async runTool(
    name: string,
    args: Record<string, unknown>
  ): Promise<Record<string, unknown>> {
    switch (name) {
      case "erp_get_vendor": {
        const q = String(args.vendorQuery).toLowerCase();
        const vendors = await procurementRepository.listVendors();
        const vendor =
          vendors.find((v) => v.id === args.vendorQuery || v.code.toLowerCase() === q || v.name.toLowerCase().includes(q)) ??
          null;
        return { found: Boolean(vendor), vendor };
      }

      case "erp_get_po_status": {
        const po = await procurementRepository.findPoById(String(args.poNumber));
        if (!po) {
          throw new AppError(404, "PO_NOT_FOUND", `PO ${args.poNumber} not found`);
        }
        return {
          poNumber: po.poNumber,
          status: po.status,
          totalAmount: po.totalAmount,
        };
      }

      case "erp_check_stock": {
        const sku = String(args.sku);
        const allMovements = await inventoryRepository.listMovements();
        const movements = allMovements.filter(
          (m) => m.sku.toLowerCase() === sku.toLowerCase()
        );
        return {
          sku,
          movementCount: movements.length,
          movements,
        };
      }

      case "erp_send_vendor_email": {
        const rec = await emailAdapter.send({
          to: String(args.to),
          subject: String(args.subject),
          body: String(args.body),
          simulateTransientFailureOnce: false,
        });
        return {
          deliveryId: rec.id,
          status: rec.status,
          compensatingNote: "Email delivery cannot be unsent; send correction notice if needed.",
        };
      }

      case "erp_export_journals": {
        const fmt = args.format === "csv" ? "csv" : "json";
        const content = await accountingIo.exportData("journals", fmt);
        return {
          format: fmt,
          content,
          compensatingNote: "Read-only export snapshot; revoke download link if issued in error.",
        };
      }

      default:
        throw new AppError(403, "MCP_TOOL_NOT_ALLOWLISTED", `Tool ${name} not allowed`);
    }
  }
}

export const mcpToolExecutor = new McpToolExecutor();
