import { Router } from "express";
import { requireAuth, requirePermission } from "../../middleware/auth";
import { validateRequest } from "../../middleware/validate";
import { createSalesOrderSchema } from "./sales.schema";
import { salesController } from "./sales.controller";

export const salesRouter = Router();

salesRouter.use(requireAuth);

salesRouter.get(
  "/orders",
  requirePermission("sales", "read"),
  salesController.listOrders
);
salesRouter.post(
  "/orders",
  requirePermission("sales", "write"),
  validateRequest({ body: createSalesOrderSchema }),
  salesController.createOrder
);
