import { AppError } from "../../middleware/errorHandler";
import { paginateAndFilter, PaginationQuery } from "../../lib/pagination";
import { RecordPaymentInput } from "./invoicing.schema";
import { invoicingRepository, PaymentRecord } from "./invoicing.repository";

export const invoicingService = {
  listInvoices(query: Partial<PaginationQuery>) {
    return paginateAndFilter(
      invoicingRepository.listInvoices(),
      query,
      (inv, q) =>
        inv.invoiceNumber.toLowerCase().includes(q) ||
        inv.customer.toLowerCase().includes(q),
      (inv) => inv.status
    );
  },

  listPayments(query: Partial<PaginationQuery>) {
    return paginateAndFilter(
      invoicingRepository.listPayments(),
      query,
      (p, q) =>
        p.paymentRef.toLowerCase().includes(q) ||
        p.invoiceNumber.toLowerCase().includes(q) ||
        p.customer.toLowerCase().includes(q),
      (p) => p.status
    );
  },

  recordPayment(input: RecordPaymentInput): PaymentRecord {
    const inv = invoicingRepository.findInvoiceById(input.invoiceId);
    if (!inv) {
      throw new AppError(
        404,
        "INVOICE_NOT_FOUND",
        `Invoice ${input.invoiceId} not found`
      );
    }
    const remaining = inv.amount - inv.paidAmount;
    if (input.amount > remaining) {
      throw new AppError(
        400,
        "PAYMENT_EXCEEDS_BALANCE",
        `Payment amount (${input.amount}) exceeds remaining balance (${remaining})`
      );
    }

    inv.paidAmount += input.amount;
    inv.status = inv.paidAmount >= inv.amount ? "Paid" : "Posted";

    const current = invoicingRepository.listPayments();
    const payment: PaymentRecord = {
      id: `pay-${Date.now()}`,
      paymentRef: `PAY-2026-${9922 + current.length}`,
      invoiceNumber: inv.invoiceNumber,
      customer: inv.customer,
      date: new Date().toISOString().slice(0, 10),
      method: input.method,
      amount: input.amount,
      status: "Paid",
    };

    return invoicingRepository.addPayment(payment);
  },
};
