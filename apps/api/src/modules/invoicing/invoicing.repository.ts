export interface SalesInvoice {
  id: string;
  invoiceNumber: string;
  orderNumber: string;
  customer: string;
  dueDate: string;
  amount: number;
  paidAmount: number;
  matchStatus: "3-Way Matched" | "Pending Receipt" | "Variance";
  status: "Draft" | "Pending Approval" | "Approved" | "Posted" | "Paid" | "Cancelled";
}

export interface PaymentRecord {
  id: string;
  paymentRef: string;
  invoiceNumber: string;
  customer: string;
  date: string;
  method: "ACH Wire" | "SEPA Transfer" | "Corporate Card";
  amount: number;
  status: "Posted" | "Paid";
}

class InvoicingRepository {
  private invoices: SalesInvoice[] = [
    {
      id: "inv-1",
      invoiceNumber: "INV-2026-5082",
      orderNumber: "SO-2026-1191",
      customer: "BioMed Dynamics",
      dueDate: "2027-01-19",
      amount: 42150,
      paidAmount: 15000,
      matchStatus: "3-Way Matched",
      status: "Posted",
    },
    {
      id: "inv-2",
      invoiceNumber: "INV-2026-5081",
      orderNumber: "SO-2026-1190",
      customer: "Vertex Energy Solutions",
      dueDate: "2027-01-16",
      amount: 63900,
      paidAmount: 63900,
      matchStatus: "3-Way Matched",
      status: "Paid",
    },
  ];

  private payments: PaymentRecord[] = [
    {
      id: "pay-1",
      paymentRef: "PAY-2026-9921",
      invoiceNumber: "INV-2026-5081",
      customer: "Vertex Energy Solutions",
      date: "2026-12-21",
      method: "ACH Wire",
      amount: 63900,
      status: "Paid",
    },
  ];

  listInvoices(): SalesInvoice[] {
    return [...this.invoices];
  }

  findInvoiceById(id: string): SalesInvoice | undefined {
    return this.invoices.find((i) => i.id === id || i.invoiceNumber === id);
  }

  listPayments(): PaymentRecord[] {
    return [...this.payments];
  }

  addPayment(p: PaymentRecord): PaymentRecord {
    this.payments.unshift(p);
    return p;
  }
}

export const invoicingRepository = new InvoicingRepository();
