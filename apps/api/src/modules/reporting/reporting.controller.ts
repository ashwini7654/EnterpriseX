import { Request, Response } from "express";
import { reportingService } from "./reporting.service";

export const reportingController = {
  getExecutiveKpis(req: Request, res: Response) {
    const kpis = reportingService.getExecutiveKpis();
    res.json({ success: true, data: kpis, requestId: req.requestId });
  },

  getCrossModuleSummary(req: Request, res: Response) {
    const summary = reportingService.getCrossModuleSummary();
    res.json({ success: true, data: summary, requestId: req.requestId });
  },
};
