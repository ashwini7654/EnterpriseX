import { NextFunction, Request, Response } from "express";
import { paginationQuerySchema } from "../../lib/pagination";
import { financeService } from "./finance.service";

export const financeController = {
  async listAccounts(req: Request, res: Response, next: NextFunction) {
    try {
      const query = paginationQuerySchema.parse(req.query);
      const result = await financeService.listAccounts(query);
      res.json({ success: true, ...result, requestId: req.requestId });
    } catch (err) {
      next(err);
    }
  },

  async listJournalEntries(req: Request, res: Response, next: NextFunction) {
    try {
      const query = paginationQuerySchema.parse(req.query);
      const result = await financeService.listJournalEntries(query);
      res.json({ success: true, ...result, requestId: req.requestId });
    } catch (err) {
      next(err);
    }
  },

  async createJournalEntry(req: Request, res: Response, next: NextFunction) {
    try {
      const created = await financeService.createJournalEntry(req.body);
      res.status(201).json({ success: true, data: created, requestId: req.requestId });
    } catch (err) {
      next(err);
    }
  },

  async listPeriods(req: Request, res: Response, next: NextFunction) {
    try {
      const periods = await financeService.listPeriods();
      res.json({ success: true, data: periods, requestId: req.requestId });
    } catch (err) {
      next(err);
    }
  },

  async togglePeriodLock(req: Request, res: Response, next: NextFunction) {
    try {
      const updated = await financeService.togglePeriodLock(String(req.params.id));
      res.json({ success: true, data: updated, requestId: req.requestId });
    } catch (err) {
      next(err);
    }
  },
};
