import { z } from "zod";

export const createVendorSchema = z.object({
  name: z.string().min(2, "Vendor name must be at least 2 characters"),
  category: z.string().min(2, "Category is required"),
  email: z.string().email("Valid billing email is required"),
  paymentTerms: z.enum(["Net 15", "Net 30", "Net 45", "Net 60"]).default("Net 30"),
  country: z.string().min(2, "Country is required"),
});

export const poLineSchema = z.object({
  sku: z.string().min(2, "SKU is required"),
  description: z.string().min(2, "Line description is required"),
  qty: z.number().int().positive("Quantity must be at least 1"),
  unitPrice: z.number().positive("Unit price must be greater than 0"),
});

export const createPurchaseOrderSchema = z.object({
  vendorId: z.string().min(1, "Vendor ID is required"),
  warehouse: z.string().min(1, "Warehouse is required"),
  expectedDate: z.string().min(1, "Expected date is required"),
  status: z.enum(["Draft", "Pending Approval"]).default("Pending Approval"),
  requestedBy: z.string().min(2).default("Marcus Thorne"),
  lines: z.array(poLineSchema).min(1, "At least one line item is required"),
});

export type CreateVendorInput = z.infer<typeof createVendorSchema>;
export type CreatePurchaseOrderInput = z.infer<typeof createPurchaseOrderSchema>;
