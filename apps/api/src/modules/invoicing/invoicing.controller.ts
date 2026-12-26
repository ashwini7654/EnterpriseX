import { NextFunction, Request, Response } from "express";
import { paginationQuerySchema } from "../../lib/pagination";
import { invoicingService } from "./invoicing.service";

export const invoicingController = {
  async listInvoices(req: Request, res: Response, next: NextFunction) {
    try {
      const query = paginationQuerySchema.parse(req.query);
      const result = await invoicingService.listInvoices(query);
      res.json({ success: true, ...result, requestId: req.requestId });
    } catch (err) {
      next(err);
    }
  },

  async listPayments(req: Request, res: Response, next: NextFunction) {
    try {
      const query = paginationQuerySchema.parse(req.query);
      const result = await invoicingService.listPayments(query);
      res.json({ success: true, ...result, requestId: req.requestId });
    } catch (err) {
      next(err);
    }
  },

  async recordPayment(req: Request, res: Response, next: NextFunction) {
    try {
      const payment = await invoicingService.recordPayment(req.body);
      res.status(201).json({ success: true, data: payment, requestId: req.requestId });
    } catch (err) {
      next(err);
    }
  },
};
