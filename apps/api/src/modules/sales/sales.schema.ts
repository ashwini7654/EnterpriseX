import { z } from "zod";

export const createSalesOrderSchema = z.object({
  customer: z.string().min(2, "Customer name is required"),
  totalAmount: z.number().positive("Total amount must be positive"),
  owner: z.string().min(2).default("Julian Mercer"),
});

export type CreateSalesOrderInput = z.infer<typeof createSalesOrderSchema>;
