import { paginateAndFilter, PaginationQuery } from "../../lib/pagination";
import { CreateStockMovementInput } from "./inventory.schema";
import { inventoryRepository, StockMovement } from "./inventory.repository";

export const inventoryService = {
  listWarehouses(query: Partial<PaginationQuery>) {
    return paginateAndFilter(
      inventoryRepository.listWarehouses(),
      query,
      (w, q) =>
        w.code.toLowerCase().includes(q) ||
        w.name.toLowerCase().includes(q) ||
        w.location.toLowerCase().includes(q),
      (w) => w.status
    );
  },

  listStockMovements(query: Partial<PaginationQuery>) {
    return paginateAndFilter(
      inventoryRepository.listMovements(),
      query,
      (m, q) =>
        m.sku.toLowerCase().includes(q) ||
        m.itemName.toLowerCase().includes(q) ||
        m.reference.toLowerCase().includes(q),
      (m) => m.type
    );
  },

  recordMovement(input: CreateStockMovementInput): StockMovement {
    const movement: StockMovement = {
      id: `sm-${Date.now()}`,
      date: new Date().toISOString().slice(0, 10),
      sku: input.sku,
      itemName: input.itemName,
      warehouse: input.warehouse,
      type: input.type,
      qtyDelta: input.qtyDelta,
      unitCost: input.unitCost,
      valuationImpact: input.qtyDelta * input.unitCost,
      reference: input.reference,
    };
    return inventoryRepository.addMovement(movement);
  },
};
