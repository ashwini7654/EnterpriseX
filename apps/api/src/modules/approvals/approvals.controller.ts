import { NextFunction, Request, Response } from "express";
import { paginationQuerySchema } from "../../lib/pagination";
import { approvalsService } from "./approvals.service";

export const approvalsController = {
  listApprovals(req: Request, res: Response) {
    const query = paginationQuerySchema.parse(req.query);
    const result = approvalsService.listApprovals(query);
    res.json({ success: true, ...result, requestId: req.requestId });
  },

  resolveApproval(req: Request, res: Response, next: NextFunction) {
    try {
      const updated = approvalsService.resolveApproval(
        String(req.params.id),
        req.body,
        {
          actorId: req.user!.sub,
          role: req.user!.role,
          tenantId: req.user!.tenantId,
          requestId: req.requestId,
        }
      );
      res.json({ success: true, data: updated, requestId: req.requestId });
    } catch (err) {
      next(err);
    }
  },
};
