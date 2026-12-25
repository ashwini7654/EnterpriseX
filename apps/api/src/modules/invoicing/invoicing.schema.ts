import { z } from "zod";

export const recordPaymentSchema = z.object({
  invoiceId: z.string().min(1, "Invoice ID is required"),
  amount: z.number().positive("Payment amount must be positive"),
  method: z.enum(["ACH Wire", "SEPA Transfer", "Corporate Card"]),
});

export type RecordPaymentInput = z.infer<typeof recordPaymentSchema>;
