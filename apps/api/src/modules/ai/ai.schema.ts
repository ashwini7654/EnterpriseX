import { z } from "zod";

export const aiAssistRequestSchema = z.object({
  query: z.string().min(2, "Query must be at least 2 characters").max(2000),
  module: z
    .enum([
      "dashboard",
      "procurement",
      "inventory",
      "sales",
      "finance",
      "approvals",
      "reports",
    ])
    .default("dashboard"),
  promptId: z.string().optional(),
  proposedAction: z.string().optional(),
  confirmationToken: z.string().optional(),
});

export const aiAssistOutputSchema = z.object({
  answer: z.string().min(1),
  citations: z.array(z.string()),
  promptVersion: z.string(),
  correlationId: z.string(),
  provider: z.string(),
  model: z.string(),
  tokenEstimate: z.number().int().nonnegative(),
  redactedPrompt: z.string(),
  hitlConfirmed: z.boolean(),
});

export type AiAssistRequest = z.infer<typeof aiAssistRequestSchema>;
export type AiAssistOutput = z.infer<typeof aiAssistOutputSchema>;
