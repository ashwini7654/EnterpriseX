import { Router } from "express";
import { validateRequest } from "../../middleware/validate";
import { recordPaymentSchema } from "./invoicing.schema";
import { invoicingController } from "./invoicing.controller";

export const invoicingRouter = Router();

invoicingRouter.get("/invoices", invoicingController.listInvoices);
invoicingRouter.get("/payments", invoicingController.listPayments);
invoicingRouter.post(
  "/payments",
  validateRequest({ body: recordPaymentSchema }),
  invoicingController.recordPayment
);
