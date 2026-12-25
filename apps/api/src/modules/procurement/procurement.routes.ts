import { Router } from "express";
import { validateRequest } from "../../middleware/validate";
import {
  createPurchaseOrderSchema,
  createVendorSchema,
} from "./procurement.schema";
import { procurementController } from "./procurement.controller";

export const procurementRouter = Router();

procurementRouter.get("/vendors", procurementController.listVendors);
procurementRouter.post(
  "/vendors",
  validateRequest({ body: createVendorSchema }),
  procurementController.createVendor
);

procurementRouter.get("/purchase-orders", procurementController.listPurchaseOrders);
procurementRouter.get("/purchase-orders/:id", procurementController.getPurchaseOrder);
procurementRouter.post(
  "/purchase-orders",
  validateRequest({ body: createPurchaseOrderSchema }),
  procurementController.createPurchaseOrder
);

procurementRouter.get("/goods-receipts", procurementController.listGoodsReceipts);
