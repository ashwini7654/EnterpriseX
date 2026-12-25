import { Router } from "express";
import {
  requireAuth,
  requirePermission,
  requireWarehouseScope,
} from "../../middleware/auth";
import { validateRequest } from "../../middleware/validate";
import { createStockMovementSchema } from "./inventory.schema";
import { inventoryController } from "./inventory.controller";

export const inventoryRouter = Router();

inventoryRouter.use(requireAuth);

inventoryRouter.get(
  "/warehouses",
  requirePermission("inventory", "read"),
  inventoryController.listWarehouses
);
inventoryRouter.get(
  "/stock-ledger",
  requirePermission("inventory", "read"),
  requireWarehouseScope(),
  inventoryController.listStockMovements
);
inventoryRouter.post(
  "/stock-ledger",
  requirePermission("inventory", "write"),
  validateRequest({ body: createStockMovementSchema }),
  requireWarehouseScope(),
  inventoryController.recordMovement
);
