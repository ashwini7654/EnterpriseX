import { NextFunction, Request, Response } from "express";
import { paginationQuerySchema } from "../../lib/pagination";
import { procurementService } from "./procurement.service";

export const procurementController = {
  async listVendors(req: Request, res: Response, next: NextFunction) {
    try {
      const query = paginationQuerySchema.parse(req.query);
      const result = await procurementService.listVendors(query);
      res.json({ success: true, ...result, requestId: req.requestId });
    } catch (err) {
      next(err);
    }
  },

  async createVendor(req: Request, res: Response, next: NextFunction) {
    try {
      const created = await procurementService.createVendor(req.body);
      res.status(201).json({ success: true, data: created, requestId: req.requestId });
    } catch (err) {
      next(err);
    }
  },

  async listPurchaseOrders(req: Request, res: Response, next: NextFunction) {
    try {
      const query = paginationQuerySchema.parse(req.query);
      const result = await procurementService.listPurchaseOrders(query);
      res.json({ success: true, ...result, requestId: req.requestId });
    } catch (err) {
      next(err);
    }
  },

  async getPurchaseOrder(req: Request, res: Response, next: NextFunction) {
    try {
      const po = await procurementService.getPurchaseOrderById(String(req.params.id));
      res.json({ success: true, data: po, requestId: req.requestId });
    } catch (err) {
      next(err);
    }
  },

  async createPurchaseOrder(req: Request, res: Response, next: NextFunction) {
    try {
      const created = await procurementService.createPurchaseOrder(req.body);
      res.status(201).json({ success: true, data: created, requestId: req.requestId });
    } catch (err) {
      next(err);
    }
  },

  async listGoodsReceipts(req: Request, res: Response, next: NextFunction) {
    try {
      const query = paginationQuerySchema.parse(req.query);
      const result = await procurementService.listGoodsReceipts(query);
      res.json({ success: true, ...result, requestId: req.requestId });
    } catch (err) {
      next(err);
    }
  },
};
