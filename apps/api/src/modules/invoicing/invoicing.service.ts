import { paginateAndFilter, PaginationQuery } from "../../lib/pagination";
import { RecordPaymentInput } from "./invoicing.schema";
import { invoicingRepository, PaymentRecord } from "./invoicing.repository";

export const invoicingService = {
  async listInvoices(query: Partial<PaginationQuery>) {
    const invoices = await invoicingRepository.listInvoices();
    return paginateAndFilter(
      invoices,
      query,
      (inv, q) =>
        inv.invoiceNumber.toLowerCase().includes(q) ||
        inv.customer.toLowerCase().includes(q),
      (inv) => inv.status
    );
  },

  async listPayments(query: Partial<PaginationQuery>) {
    const payments = await invoicingRepository.listPayments();
    return paginateAndFilter(
      payments,
      query,
      (p, q) =>
        p.paymentRef.toLowerCase().includes(q) ||
        p.invoiceNumber.toLowerCase().includes(q) ||
        p.customer.toLowerCase().includes(q),
      (p) => p.status
    );
  },

  async recordPayment(input: RecordPaymentInput): Promise<PaymentRecord> {
    return invoicingRepository.recordPaymentTx(
      input.invoiceId,
      input.amount,
      input.method
    );
  },
};
