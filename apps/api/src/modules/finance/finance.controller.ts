import { NextFunction, Request, Response } from "express";
import { paginationQuerySchema } from "../../lib/pagination";
import { financeService } from "./finance.service";

export const financeController = {
  listAccounts(req: Request, res: Response) {
    const query = paginationQuerySchema.parse(req.query);
    const result = financeService.listAccounts(query);
    res.json({ success: true, ...result, requestId: req.requestId });
  },

  listJournalEntries(req: Request, res: Response) {
    const query = paginationQuerySchema.parse(req.query);
    const result = financeService.listJournalEntries(query);
    res.json({ success: true, ...result, requestId: req.requestId });
  },

  createJournalEntry(req: Request, res: Response, next: NextFunction) {
    try {
      const created = financeService.createJournalEntry(req.body);
      res.status(201).json({ success: true, data: created, requestId: req.requestId });
    } catch (err) {
      next(err);
    }
  },

  listPeriods(req: Request, res: Response) {
    const periods = financeService.listPeriods();
    res.json({ success: true, data: periods, requestId: req.requestId });
  },

  togglePeriodLock(req: Request, res: Response, next: NextFunction) {
    try {
      const updated = financeService.togglePeriodLock(String(req.params.id));
      res.json({ success: true, data: updated, requestId: req.requestId });
    } catch (err) {
      next(err);
    }
  },
};
