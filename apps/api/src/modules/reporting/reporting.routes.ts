import { Router } from "express";
import { requireAuth, requirePermission } from "../../middleware/auth";
import { reportingController } from "./reporting.controller";

export const reportingRouter = Router();

reportingRouter.use(requireAuth);

reportingRouter.get(
  "/kpis",
  requirePermission("reporting", "read"),
  reportingController.getExecutiveKpis
);
reportingRouter.get(
  "/summary",
  requirePermission("reporting", "read"),
  reportingController.getCrossModuleSummary
);
