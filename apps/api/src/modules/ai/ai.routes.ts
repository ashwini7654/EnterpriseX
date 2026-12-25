import { Router } from "express";
import { validateRequest } from "../../middleware/validate";
import { aiAssistRequestSchema } from "./ai.schema";
import { aiController } from "./ai.controller";

export const aiRouter = Router();

aiRouter.post(
  "/assist",
  validateRequest({ body: aiAssistRequestSchema }),
  aiController.assist
);
aiRouter.get("/metadata", aiController.listMetadata);
aiRouter.get("/prompts", aiController.listPrompts);
