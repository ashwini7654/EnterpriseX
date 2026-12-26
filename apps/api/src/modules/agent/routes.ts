import { NextFunction, Request, Response, Router } from "express";
import { z } from "zod";
import { requireAuth, requirePermission } from "../../middleware/auth";
import { validateRequest } from "../../middleware/validate";
import { agentWorkflowOrchestrator } from "./orchestrator";

const runAgentSchema = z.object({
  idempotencyKey: z.string().min(4),
  poNumber: z.string().min(3),
  invoiceAmount: z.number().positive().optional(),
  maxIterations: z.number().int().positive().max(20).optional(),
});

const approveAgentSchema = z.object({
  decision: z.enum(["approved", "rejected"]),
});

export const agentRouter = Router();

agentRouter.use(requireAuth);

agentRouter.post(
  "/p2p/run",
  requirePermission("ai", "assist"),
  validateRequest({ body: runAgentSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { checkpoint, deduplicated } = await agentWorkflowOrchestrator.startRun({
        ...req.body,
        tenantId: req.user!.tenantId,
        role: req.user!.role,
      });
      res.status(deduplicated ? 200 : 201).json({
        success: true,
        deduplicated,
        data: checkpoint,
        requestId: req.requestId,
      });
    } catch (err) {
      next(err);
    }
  }
);

agentRouter.post(
  "/p2p/:id/approve",
  requirePermission("approvals", "decide"),
  validateRequest({ body: approveAgentSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const updated = await agentWorkflowOrchestrator.approveAndResume(
        String(req.params.id),
        req.body.decision,
        req.user!.sub,
        req.user!.role
      );
      res.json({ success: true, data: updated, requestId: req.requestId });
    } catch (err) {
      next(err);
    }
  }
);

agentRouter.get(
  "/p2p/:id",
  requirePermission("ai", "assist"),
  (req: Request, res: Response, next: NextFunction) => {
    try {
      const cp = agentWorkflowOrchestrator.getRun(String(req.params.id));
      res.json({ success: true, data: cp, requestId: req.requestId });
    } catch (err) {
      next(err);
    }
  }
);
