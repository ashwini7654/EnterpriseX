import { z } from "zod";

export const resolveApprovalSchema = z.object({
  decision: z.enum(["Approved", "Cancelled"]),
  role: z
    .enum([
      "Department Manager",
      "Finance Officer",
      "ERP Administrator",
      "Procurement Officer",
      "Warehouse Operator",
      "Sales User",
    ])
    .default("ERP Administrator"),
  comment: z.string().optional(),
});

export type ResolveApprovalInput = z.infer<typeof resolveApprovalSchema>;
