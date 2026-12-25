import { NextFunction, Request, Response } from "express";
import { paginationQuerySchema } from "../../lib/pagination";
import { invoicingService } from "./invoicing.service";

export const invoicingController = {
  listInvoices(req: Request, res: Response) {
    const query = paginationQuerySchema.parse(req.query);
    const result = invoicingService.listInvoices(query);
    res.json({ success: true, ...result, requestId: req.requestId });
  },

  listPayments(req: Request, res: Response) {
    const query = paginationQuerySchema.parse(req.query);
    const result = invoicingService.listPayments(query);
    res.json({ success: true, ...result, requestId: req.requestId });
  },

  recordPayment(req: Request, res: Response, next: NextFunction) {
    try {
      const payment = invoicingService.recordPayment(req.body);
      res.status(201).json({ success: true, data: payment, requestId: req.requestId });
    } catch (err) {
      next(err);
    }
  },
};
