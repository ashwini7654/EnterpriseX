import { dbManager, DEFAULT_ORG_ID } from "../../db/client";
import { AppError } from "../../middleware/errorHandler";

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

  async listInvoices(organizationId = DEFAULT_ORG_ID): Promise<SalesInvoice[]> {
    if (!dbManager.isConfigured()) {
      return [...this.invoices];
    }
    const pool = dbManager.getPool();
    const { rows } = await pool.query<{
      id: string;
      invoice_number: string;
      order_number: string | null;
      customer_name: string;
      due_date: Date;
      total_amount: string;
      paid_amount: string;
      match_status: SalesInvoice["matchStatus"];
      status: SalesInvoice["status"];
    }>(
      `SELECT inv.id::text, inv.invoice_number, so.order_number, inv.customer_name,
              inv.due_date, inv.total_amount::text, inv.paid_amount::text,
              inv.match_status, inv.status
       FROM invoices inv
       LEFT JOIN sales_orders so ON so.id = inv.sales_order_id
       WHERE inv.organization_id = $1
       ORDER BY inv.created_at DESC`,
      [organizationId]
    );
    return rows.map((r) => ({
      id: r.id,
      invoiceNumber: r.invoice_number,
      orderNumber: r.order_number ?? "SO-DIRECT",
      customer: r.customer_name,
      dueDate: new Date(r.due_date).toISOString().slice(0, 10),
      amount: Number(r.total_amount),
      paidAmount: Number(r.paid_amount),
      matchStatus: r.match_status,
      status: r.status,
    }));
  }

  async findInvoiceById(id: string, organizationId = DEFAULT_ORG_ID): Promise<SalesInvoice | undefined> {
    if (!dbManager.isConfigured()) {
      return this.invoices.find((i) => i.id === id || i.invoiceNumber === id);
    }
    const all = await this.listInvoices(organizationId);
    return all.find((i) => i.id === id || i.invoiceNumber === id);
  }

  async listPayments(organizationId = DEFAULT_ORG_ID): Promise<PaymentRecord[]> {
    if (!dbManager.isConfigured()) {
      return [...this.payments];
    }
    const pool = dbManager.getPool();
    const { rows } = await pool.query<{
      id: string;
      payment_ref: string;
      invoice_number: string;
      customer_name: string;
      payment_date: Date;
      method: PaymentRecord["method"];
      amount: string;
      status: PaymentRecord["status"];
    }>(
      `SELECT p.id::text, p.payment_ref, inv.invoice_number, inv.customer_name,
              p.payment_date, p.method, p.amount::text, p.status
       FROM payments p
       JOIN invoices inv ON inv.id = p.invoice_id
       WHERE p.organization_id = $1
       ORDER BY p.payment_date DESC`,
      [organizationId]
    );
    return rows.map((r) => ({
      id: r.id,
      paymentRef: r.payment_ref,
      invoiceNumber: r.invoice_number,
      customer: r.customer_name,
      date: new Date(r.payment_date).toISOString().slice(0, 10),
      method: r.method,
      amount: Number(r.amount),
      status: r.status,
    }));
  }

  async recordPaymentTx(
    invoiceIdOrNumber: string,
    amount: number,
    method: PaymentRecord["method"],
    organizationId = DEFAULT_ORG_ID
  ): Promise<PaymentRecord> {
    if (!dbManager.isConfigured()) {
      const inv = this.invoices.find(
        (i) => i.id === invoiceIdOrNumber || i.invoiceNumber === invoiceIdOrNumber
      );
      if (!inv) {
        throw new AppError(404, "INVOICE_NOT_FOUND", `Invoice ${invoiceIdOrNumber} not found`);
      }
      const remaining = inv.amount - inv.paidAmount;
      if (amount > remaining) {
        throw new AppError(
          400,
          "PAYMENT_EXCEEDS_BALANCE",
          `Payment amount (${amount}) exceeds remaining balance (${remaining})`
        );
      }
      inv.paidAmount += amount;
      inv.status = inv.paidAmount >= inv.amount ? "Paid" : "Posted";
      const payment: PaymentRecord = {
        id: `pay-${Date.now()}`,
        paymentRef: `PAY-2026-${9922 + this.payments.length}`,
        invoiceNumber: inv.invoiceNumber,
        customer: inv.customer,
        date: new Date().toISOString().slice(0, 10),
        method,
        amount,
        status: "Paid",
      };
      this.payments.unshift(payment);
      return payment;
    }

    return dbManager.withTransaction(async (tx) => {
      const invRes = await tx.query<{
        id: string;
        invoice_number: string;
        customer_name: string;
        total_amount: string;
        paid_amount: string;
      }>(
        `SELECT id::text, invoice_number, customer_name, total_amount::text, paid_amount::text
         FROM invoices
         WHERE organization_id = $1 AND (id::text = $2 OR invoice_number = $2)
         FOR UPDATE`,
        [organizationId, invoiceIdOrNumber]
      );
      const inv = invRes.rows[0];
      if (!inv) {
        throw new AppError(404, "INVOICE_NOT_FOUND", `Invoice ${invoiceIdOrNumber} not found`);
      }

      const totalAmount = Number(inv.total_amount);
      const paidAmount = Number(inv.paid_amount);
      const remaining = totalAmount - paidAmount;
      if (amount > remaining) {
        throw new AppError(
          400,
          "PAYMENT_EXCEEDS_BALANCE",
          `Payment amount (${amount}) exceeds remaining balance (${remaining})`
        );
      }

      const newPaid = paidAmount + amount;
      const newStatus = newPaid >= totalAmount ? "Paid" : "Posted";
      await tx.query(
        `UPDATE invoices SET paid_amount = $1, status = $2 WHERE id = $3::uuid`,
        [newPaid, newStatus, inv.id]
      );

      const paymentRef = `PAY-2026-${Date.now().toString().slice(-6)}`;
      const payRes = await tx.query<{ id: string }>(
        `INSERT INTO payments (organization_id, invoice_id, payment_ref, method, amount, status)
         VALUES ($1, $2::uuid, $3, $4, $5, 'Paid')
         RETURNING id::text`,
        [organizationId, inv.id, paymentRef, method, amount]
      );

      return {
        id: payRes.rows[0].id,
        paymentRef,
        invoiceNumber: inv.invoice_number,
        customer: inv.customer_name,
        date: new Date().toISOString().slice(0, 10),
        method,
        amount,
        status: "Paid",
      };
    });
  }
}

export const invoicingRepository = new InvoicingRepository();
