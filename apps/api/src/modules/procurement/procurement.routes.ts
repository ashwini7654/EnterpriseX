import { Router } from "express";
import {
  requireAuth,
  requirePermission,
  requireWarehouseScope,
} from "../../middleware/auth";
import { validateRequest } from "../../middleware/validate";
import {
  createPurchaseOrderSchema,
  createVendorSchema,
} from "./procurement.schema";
import { procurementController } from "./procurement.controller";

export const procurementRouter = Router();

procurementRouter.use(requireAuth);

procurementRouter.get(
  "/vendors",
  requirePermission("procurement", "read"),
  procurementController.listVendors
);
procurementRouter.post(
  "/vendors",
  requirePermission("procurement", "write"),
  validateRequest({ body: createVendorSchema }),
  procurementController.createVendor
);

procurementRouter.get(
  "/purchase-orders",
  requirePermission("procurement", "read"),
  procurementController.listPurchaseOrders
);
procurementRouter.get(
  "/purchase-orders/:id",
  requirePermission("procurement", "read"),
  procurementController.getPurchaseOrder
);
procurementRouter.post(
  "/purchase-orders",
  requirePermission("procurement", "write"),
  validateRequest({ body: createPurchaseOrderSchema }),
  requireWarehouseScope(),
  procurementController.createPurchaseOrder
);

procurementRouter.get(
  "/goods-receipts",
  requirePermission("procurement", "read"),
  procurementController.listGoodsReceipts
);
