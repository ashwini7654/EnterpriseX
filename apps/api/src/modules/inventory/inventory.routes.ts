import { Router } from "express";
import { validateRequest } from "../../middleware/validate";
import { createStockMovementSchema } from "./inventory.schema";
import { inventoryController } from "./inventory.controller";

export const inventoryRouter = Router();

inventoryRouter.get("/warehouses", inventoryController.listWarehouses);
inventoryRouter.get("/stock-ledger", inventoryController.listStockMovements);
inventoryRouter.post(
  "/stock-ledger",
  validateRequest({ body: createStockMovementSchema }),
  inventoryController.recordMovement
);
