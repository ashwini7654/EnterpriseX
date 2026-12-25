import { Router } from "express";
import { requireAuth, requirePermission } from "../../middleware/auth";
import { validateRequest } from "../../middleware/validate";
import { resolveApprovalSchema } from "./approvals.schema";
import { approvalsController } from "./approvals.controller";

export const approvalsRouter = Router();

approvalsRouter.use(requireAuth);

approvalsRouter.get(
  "/",
  requirePermission("approvals", "read"),
  approvalsController.listApprovals
);
approvalsRouter.post(
  "/:id/decision",
  requirePermission("approvals", "decide"),
  validateRequest({ body: resolveApprovalSchema }),
  approvalsController.resolveApproval
);
