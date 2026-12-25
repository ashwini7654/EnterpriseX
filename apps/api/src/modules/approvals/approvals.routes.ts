import { Router } from "express";
import { validateRequest } from "../../middleware/validate";
import { resolveApprovalSchema } from "./approvals.schema";
import { approvalsController } from "./approvals.controller";

export const approvalsRouter = Router();

approvalsRouter.get("/", approvalsController.listApprovals);
approvalsRouter.post(
  "/:id/decision",
  validateRequest({ body: resolveApprovalSchema }),
  approvalsController.resolveApproval
);
