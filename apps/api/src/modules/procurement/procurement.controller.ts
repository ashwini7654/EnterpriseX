import { NextFunction, Request, Response } from "express";
import { paginationQuerySchema } from "../../lib/pagination";
import { procurementService } from "./procurement.service";

export const procurementController = {
  listVendors(req: Request, res: Response) {
    const query = paginationQuerySchema.parse(req.query);
    const result = procurementService.listVendors(query);
    res.json({ success: true, ...result, requestId: req.requestId });
  },

  createVendor(req: Request, res: Response) {
    const created = procurementService.createVendor(req.body);
    res.status(201).json({ success: true, data: created, requestId: req.requestId });
  },

  listPurchaseOrders(req: Request, res: Response) {
    const query = paginationQuerySchema.parse(req.query);
    const result = procurementService.listPurchaseOrders(query);
    res.json({ success: true, ...result, requestId: req.requestId });
  },

  getPurchaseOrder(req: Request, res: Response, next: NextFunction) {
    try {
      const po = procurementService.getPurchaseOrderById(String(req.params.id));
      res.json({ success: true, data: po, requestId: req.requestId });
    } catch (err) {
      next(err);
    }
  },

  createPurchaseOrder(req: Request, res: Response, next: NextFunction) {
    try {
      const created = procurementService.createPurchaseOrder(req.body);
      res.status(201).json({ success: true, data: created, requestId: req.requestId });
    } catch (err) {
      next(err);
    }
  },

  listGoodsReceipts(req: Request, res: Response) {
    const query = paginationQuerySchema.parse(req.query);
    const result = procurementService.listGoodsReceipts(query);
    res.json({ success: true, ...result, requestId: req.requestId });
  },
};
