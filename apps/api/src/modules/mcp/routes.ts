import { NextFunction, Request, Response, Router } from "express";
import { z } from "zod";
import { requireAuth } from "../../middleware/auth";
import { validateRequest } from "../../middleware/validate";
import { MCP_TOOL_REGISTRY } from "./registry";
import { mcpToolExecutor } from "./executor";

const executeSchema = z.object({
  toolName: z.string().min(2),
  arguments: z.record(z.unknown()).default({}),
  approvalToken: z.string().optional(),
  idempotencyKey: z.string().optional(),
});

export const mcpRouter = Router();

mcpRouter.use(requireAuth);

mcpRouter.get("/tools", (req: Request, res: Response) => {
  const tools = Object.values(MCP_TOOL_REGISTRY).map((t) => ({
    name: t.name,
    description: t.description,
    mode: t.mode,
    requiredScope: t.requiredScope,
    timeoutMs: t.timeoutMs,
    inputSchema: t.jsonSchema,
    errorContract: t.errorContract,
  }));

  res.json({
    success: true,
    data: tools,
    requestId: req.requestId,
  });
});

mcpRouter.post(
  "/execute",
  validateRequest({ body: executeSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const outcome = await mcpToolExecutor.execute(req.body, {
        actorId: req.user!.sub,
        role: req.user!.role,
        tenantId: req.user!.tenantId,
        requestId: req.requestId,
      });

      res.json({
        success: true,
        ...outcome,
        requestId: req.requestId,
      });
    } catch (err) {
      next(err);
    }
  }
);
