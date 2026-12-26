import { NextFunction, Request, Response } from "express";
import { reportingService } from "./reporting.service";

export const reportingController = {
  async getExecutiveKpis(req: Request, res: Response, next: NextFunction) {
    try {
      const kpis = await reportingService.getExecutiveKpis();
      res.json({ success: true, data: kpis, requestId: req.requestId });
    } catch (err) {
      next(err);
    }
  },

  async getCrossModuleSummary(req: Request, res: Response, next: NextFunction) {
    try {
      const summary = await reportingService.getCrossModuleSummary();
      res.json({ success: true, data: summary, requestId: req.requestId });
    } catch (err) {
      next(err);
    }
  },
};
