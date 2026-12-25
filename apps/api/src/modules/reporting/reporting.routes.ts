import { Router } from "express";
import { reportingController } from "./reporting.controller";

export const reportingRouter = Router();

reportingRouter.get("/kpis", reportingController.getExecutiveKpis);
reportingRouter.get("/summary", reportingController.getCrossModuleSummary);
