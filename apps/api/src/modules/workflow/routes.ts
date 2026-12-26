import { NextFunction, Request, Response, Router } from "express";
import { z } from "zod";
import { requireAuth, requirePermission } from "../../middleware/auth";
import { validateRequest } from "../../middleware/validate";
import { p2pWorkflowEngine } from "./engine";

const createP2pSchema = z.object({
  idempotencyKey: z.string().min(4),
  poNumber: z.string().min(3),
  vendorName: z.string().min(2),
  warehouse: z.string().min(2),
  sku: z.string().min(2),
  qty: z.number().int().positive(),
  unitPrice: z.number().positive(),
  invoiceAmount: z.number().positive().optional(),
});

const advanceSchema = z.object({
  simulateJournalFailure: z.boolean().optional().default(false),
});

export const workflowRouter = Router();

workflowRouter.use(requireAuth);

workflowRouter.post(
  "/p2p",
  requirePermission("procurement", "write"),
  validateRequest({ body: createP2pSchema }),
  (req: Request, res: Response) => {
    const { instance, deduplicated } = p2pWorkflowEngine.createWorkflow({
      ...req.body,
      tenantId: req.user!.tenantId,
    });
    res.status(deduplicated ? 200 : 201).json({
      success: true,
      deduplicated,
      data: instance,
      requestId: req.requestId,
    });
  }
);

workflowRouter.post(
  "/p2p/:id/advance",
  requirePermission("approvals", "decide"),
  validateRequest({ body: advanceSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const updated = await p2pWorkflowEngine.advance(String(req.params.id), {
        role: req.user!.role,
        simulateJournalFailure: req.body.simulateJournalFailure,
      });
      res.json({ success: true, data: updated, requestId: req.requestId });
    } catch (err) {
      next(err);
    }
  }
);

workflowRouter.post(
  "/p2p/:id/compensate",
  requirePermission("approvals", "decide"),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const updated = await p2pWorkflowEngine.compensate(
        String(req.params.id),
        typeof req.body?.reason === "string" ? req.body.reason : "Manual compensation"
      );
      res.json({ success: true, data: updated, requestId: req.requestId });
    } catch (err) {
      next(err);
    }
  }
);

workflowRouter.get(
  "/p2p/:id",
  requirePermission("procurement", "read"),
  (req: Request, res: Response, next: NextFunction) => {
    try {
      const instance = p2pWorkflowEngine.getWorkflow(String(req.params.id));
      res.json({ success: true, data: instance, requestId: req.requestId });
    } catch (err) {
      next(err);
    }
  }
);
