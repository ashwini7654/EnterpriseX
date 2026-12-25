import { Router } from "express";
import { requireAuth, requirePermission } from "../../middleware/auth";
import { validateRequest } from "../../middleware/validate";
import { aiAssistRequestSchema } from "./ai.schema";
import { aiController } from "./ai.controller";
import { createAiRateLimiter } from "./security";

export const aiRouter = Router();

aiRouter.use(requireAuth);
aiRouter.use(createAiRateLimiter());

aiRouter.post(
  "/assist",
  requirePermission("ai", "assist"),
  validateRequest({ body: aiAssistRequestSchema }),
  aiController.assist
);
aiRouter.get("/metadata", aiController.listMetadata);
aiRouter.get("/prompts", aiController.listPrompts);
