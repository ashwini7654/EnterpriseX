import { Request, Response } from "express";
import { paginationQuerySchema } from "../../lib/pagination";
import { inventoryService } from "./inventory.service";

export const inventoryController = {
  listWarehouses(req: Request, res: Response) {
    const query = paginationQuerySchema.parse(req.query);
    const result = inventoryService.listWarehouses(query);
    res.json({ success: true, ...result, requestId: req.requestId });
  },

  listStockMovements(req: Request, res: Response) {
    const query = paginationQuerySchema.parse(req.query);
    const result = inventoryService.listStockMovements(query);
    res.json({ success: true, ...result, requestId: req.requestId });
  },

  recordMovement(req: Request, res: Response) {
    const created = inventoryService.recordMovement(req.body);
    res.status(201).json({ success: true, data: created, requestId: req.requestId });
  },
};
