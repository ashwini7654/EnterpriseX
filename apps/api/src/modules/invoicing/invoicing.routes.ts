import { Router } from "express";
import { requireAuth, requirePermission } from "../../middleware/auth";
import { validateRequest } from "../../middleware/validate";
import { recordPaymentSchema } from "./invoicing.schema";
import { invoicingController } from "./invoicing.controller";

export const invoicingRouter = Router();

invoicingRouter.use(requireAuth);

invoicingRouter.get(
  "/invoices",
  requirePermission("invoicing", "read"),
  invoicingController.listInvoices
);
invoicingRouter.get(
  "/payments",
  requirePermission("invoicing", "read"),
  invoicingController.listPayments
);
invoicingRouter.post(
  "/payments",
  requirePermission("invoicing", "write"),
  validateRequest({ body: recordPaymentSchema }),
  invoicingController.recordPayment
);
