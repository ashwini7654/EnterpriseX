import { Request, Response } from "express";
import { paginationQuerySchema } from "../../lib/pagination";
import { salesService } from "./sales.service";

export const salesController = {
  listOrders(req: Request, res: Response) {
    const query = paginationQuerySchema.parse(req.query);
    const result = salesService.listOrders(query);
    res.json({ success: true, ...result, requestId: req.requestId });
  },

  createOrder(req: Request, res: Response) {
    const created = salesService.createOrder(req.body);
    res.status(201).json({ success: true, data: created, requestId: req.requestId });
  },
};
