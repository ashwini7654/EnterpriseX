import { NextFunction, Request, Response, Router } from "express";
import { z } from "zod";
import { requireAuth, requirePermission } from "../../middleware/auth";
import { validateRequest } from "../../middleware/validate";
import { erpJobQueue } from "./queue";

const enqueueJobSchema = z.object({
  idempotencyKey: z.string().min(4),
  type: z.enum(["email.send", "ai.index_document"]),
  data: z.record(z.unknown()).default({}),
  simulatePermanentFailure: z.boolean().optional().default(false),
});

export const jobsRouter = Router();

jobsRouter.use(requireAuth);

jobsRouter.post(
  "/enqueue",
  requirePermission("procurement", "write"),
  validateRequest({ body: enqueueJobSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await erpJobQueue.enqueue({
        idempotencyKey: req.body.idempotencyKey,
        tenantId: req.user!.tenantId,
        type: req.body.type,
        data: req.body.data,
        simulatePermanentFailure: req.body.simulatePermanentFailure,
      });
      res.status(result.deduplicated ? 200 : 202).json({
        success: true,
        data: result,
        requestId: req.requestId,
      });
    } catch (err) {
      next(err);
    }
  }
);

jobsRouter.get(
  "/dlq",
  requirePermission("reporting", "read"),
  (req: Request, res: Response) => {
    const items = erpJobQueue.listDeadLetters(req.user!.tenantId);
    res.json({
      success: true,
      data: items,
      requestId: req.requestId,
    });
  }
);

jobsRouter.post(
  "/dlq/:id/retry",
  requirePermission("approvals", "decide"),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const recovered = await erpJobQueue.retryDeadLetter(String(req.params.id));
      res.json({
        success: true,
        data: recovered,
        requestId: req.requestId,
      });
    } catch (err) {
      next(err);
    }
  }
);
