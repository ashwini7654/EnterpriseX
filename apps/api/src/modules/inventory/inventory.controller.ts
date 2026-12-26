import { NextFunction, Request, Response } from "express";
import { paginationQuerySchema } from "../../lib/pagination";
import { inventoryService } from "./inventory.service";

export const inventoryController = {
  async listWarehouses(req: Request, res: Response, next: NextFunction) {
    try {
      const query = paginationQuerySchema.parse(req.query);
      const result = await inventoryService.listWarehouses(query);
      res.json({ success: true, ...result, requestId: req.requestId });
    } catch (err) {
      next(err);
    }
  },

  async listStockMovements(req: Request, res: Response, next: NextFunction) {
    try {
      const query = paginationQuerySchema.parse(req.query);
      const result = await inventoryService.listStockMovements(query);
      res.json({ success: true, ...result, requestId: req.requestId });
    } catch (err) {
      next(err);
    }
  },

  async recordMovement(req: Request, res: Response, next: NextFunction) {
    try {
      const created = await inventoryService.recordMovement(req.body);
      res.status(201).json({ success: true, data: created, requestId: req.requestId });
    } catch (err) {
      next(err);
    }
  },
};
