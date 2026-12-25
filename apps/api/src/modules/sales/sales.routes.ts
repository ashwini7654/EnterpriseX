import { Router } from "express";
import { validateRequest } from "../../middleware/validate";
import { createSalesOrderSchema } from "./sales.schema";
import { salesController } from "./sales.controller";

export const salesRouter = Router();

salesRouter.get("/orders", salesController.listOrders);
salesRouter.post(
  "/orders",
  validateRequest({ body: createSalesOrderSchema }),
  salesController.createOrder
);
