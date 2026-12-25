import { NextFunction, Request, Response } from "express";
import { aiOrchestrator } from "./orchestrator";
import { PROMPT_TEMPLATES } from "./prompts";

export const aiController = {
  async assist(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await aiOrchestrator.assist(req.body, req.requestId, {
        actorId: req.user?.sub,
        role: req.user?.role,
        tenantId: req.user?.tenantId,
      });
      res.json({
        success: true,
        data: result,
        requestId: req.requestId,
      });
    } catch (err) {
      next(err);
    }
  },

  listMetadata(req: Request, res: Response) {
    res.json({
      success: true,
      data: aiOrchestrator.listMetadata(),
      requestId: req.requestId,
    });
  },

  listPrompts(req: Request, res: Response) {
    res.json({
      success: true,
      data: Object.values(PROMPT_TEMPLATES).map((p) => ({
        id: p.id,
        version: p.version,
        fullVersion: p.fullVersion,
        module: p.module,
        description: p.description,
      })),
      requestId: req.requestId,
    });
  },
};
