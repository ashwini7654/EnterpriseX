import { z } from "zod";

export const createStockMovementSchema = z.object({
  sku: z.string().min(2, "SKU is required"),
  itemName: z.string().min(2, "Item name is required"),
  warehouse: z.string().min(2, "Warehouse code is required"),
  type: z.enum(["Receipt", "Issue", "Adjustment", "Transfer"]),
  qtyDelta: z.number().int().refine((n) => n !== 0, "Quantity delta cannot be zero"),
  unitCost: z.number().positive("Unit cost must be positive"),
  reference: z.string().min(2, "Reference ID is required"),
});

export type CreateStockMovementInput = z.infer<typeof createStockMovementSchema>;
