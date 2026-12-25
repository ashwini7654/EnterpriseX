import { AppError } from "../middleware/errorHandler";
import { DbClient } from "./client";

/**
 * Executes a callback inside an explicit SQL transaction (BEGIN / COMMIT / ROLLBACK).
 * Concurrency-control pattern: callers should acquire row locks using
 * `SELECT ... FOR UPDATE` on inventory balances or financial periods inside `fn`.
 */
export async function withTransaction<T>(
  client: DbClient,
  fn: (tx: DbClient) => Promise<T>
): Promise<T> {
  await client.query("BEGIN");
  try {
    const result = await fn(client);
    await client.query("COMMIT");
    return result;
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  }
}

export interface LedgerLineInput {
  accountCode: string;
  debit: number;
  credit: number;
}

/**
 * Enforces double-entry accounting invariant: sum(debits) === sum(credits) > 0.
 */
export function assertBalancedLedgerLines(lines: LedgerLineInput[]): void {
  if (lines.length < 2) {
    throw new AppError(
      400,
      "INVALID_LEDGER_LINES",
      "A journal entry requires at least two lines."
    );
  }
  let totalDebit = 0;
  let totalCredit = 0;
  for (const line of lines) {
    if (line.debit < 0 || line.credit < 0) {
      throw new AppError(400, "NEGATIVE_AMOUNT", "Debit and credit must be non-negative.");
    }
    if (line.debit > 0 && line.credit > 0) {
      throw new AppError(400, "DUAL_SIDED_LINE", "A single line cannot have both debit and credit.");
    }
    totalDebit += line.debit;
    totalCredit += line.credit;
  }
  if (totalDebit <= 0 || Math.abs(totalDebit - totalCredit) > 0.001) {
    throw new AppError(
      400,
      "UNBALANCED_JOURNAL_ENTRY",
      `Journal entry is unbalanced (debits=${totalDebit}, credits=${totalCredit}).`
    );
  }
}

export interface InvoiceRecord {
  id: string;
  organizationId: string;
  invoiceNumber: string;
  idempotencyKey: string;
  totalAmount: number;
}

/**
 * Guards against duplicate invoice posting via organization + idempotencyKey / invoiceNumber.
 */
export class TransactionalInvoiceGuard {
  private postedInvoices: InvoiceRecord[] = [];

  async postInvoice(
    client: DbClient,
    input: InvoiceRecord
  ): Promise<InvoiceRecord> {
    return withTransaction(client, async () => {
      const dupKey = this.postedInvoices.find(
        (inv) =>
          inv.organizationId === input.organizationId &&
          (inv.idempotencyKey === input.idempotencyKey ||
            inv.invoiceNumber === input.invoiceNumber)
      );
      if (dupKey) {
        throw new AppError(
          409,
          "DUPLICATE_INVOICE",
          `Invoice ${input.invoiceNumber} or idempotency key already exists for organization.`
        );
      }
      this.postedInvoices.push(input);
      return input;
    });
  }
}
