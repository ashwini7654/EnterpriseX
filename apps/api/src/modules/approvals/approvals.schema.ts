import { z } from "zod";

export const resolveApprovalSchema = z.object({
  decision: z.enum(["Approved", "Cancelled"]),
  comment: z.string().optional(),
});

export type ResolveApprovalInput = z.infer<typeof resolveApprovalSchema>;
