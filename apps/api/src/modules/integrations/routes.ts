import { NextFunction, Request, Response, Router } from "express";
import { requireAuth, requirePermission } from "../../middleware/auth";
import { validateRequest } from "../../middleware/validate";
import { emailAdapter, sendEmailSchema } from "./email";
import { storageAdapter, uploadDocumentSchema } from "./storage";
import {
  vendorWebhookPayloadSchema,
  vendorWebhookReceiver,
} from "./vendorWebhook";
import {
  accountingExportSchema,
  accountingImportSchema,
  accountingIo,
} from "./accountingIo";

export const integrationsRouter = Router();

// HMAC-SHA256 verified webhook (no Bearer JWT required)
integrationsRouter.post(
  "/webhooks/vendor",
  validateRequest({ body: vendorWebhookPayloadSchema }),
  (req: Request, res: Response, next: NextFunction) => {
    try {
      const sig = req.header("x-webhook-signature");
      const result = vendorWebhookReceiver.receive(req.body, sig);
      res.status(result.deduplicated ? 200 : 202).json({
        success: true,
        ...result,
        requestId: req.requestId,
      });
    } catch (err) {
      next(err);
    }
  }
);

// Authenticated integration endpoints
integrationsRouter.post(
  "/email/send",
  requireAuth,
  requirePermission("procurement", "write"),
  validateRequest({ body: sendEmailSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const record = await emailAdapter.send(req.body);
      res.status(201).json({ success: true, data: record, requestId: req.requestId });
    } catch (err) {
      next(err);
    }
  }
);

integrationsRouter.post(
  "/documents",
  requireAuth,
  requirePermission("procurement", "write"),
  validateRequest({ body: uploadDocumentSchema }),
  (req: Request, res: Response, next: NextFunction) => {
    try {
      const doc = storageAdapter.store(req.body);
      res.status(201).json({ success: true, data: doc, requestId: req.requestId });
    } catch (err) {
      next(err);
    }
  }
);

integrationsRouter.post(
  "/accounting/export",
  requireAuth,
  requirePermission("finance", "read"),
  validateRequest({ body: accountingExportSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const content = await accountingIo.exportData(req.body.target, req.body.format);
      res.json({
        success: true,
        data: { format: req.body.format, content },
        requestId: req.requestId,
      });
    } catch (err) {
      next(err);
    }
  }
);

integrationsRouter.post(
  "/accounting/import",
  requireAuth,
  requirePermission("finance", "write"),
  validateRequest({ body: accountingImportSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await accountingIo.importJournals(req.body.format, req.body.payload);
      res.status(201).json({ success: true, data: result, requestId: req.requestId });
    } catch (err) {
      next(err);
    }
  }
);
