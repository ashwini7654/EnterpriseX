import { AppError } from "../../middleware/errorHandler";
import { paginateAndFilter, PaginationQuery } from "../../lib/pagination";
import { CreateJournalEntryInput } from "./finance.schema";
import {
  FinancialPeriod,
  financeRepository,
  JournalEntry,
} from "./finance.repository";

export const financeService = {
  listAccounts(query: Partial<PaginationQuery>) {
    return paginateAndFilter(
      financeRepository.listAccounts(),
      query,
      (a, q) =>
        a.code.toLowerCase().includes(q) || a.name.toLowerCase().includes(q),
      (a) => a.type
    );
  },

  listJournalEntries(query: Partial<PaginationQuery>) {
    return paginateAndFilter(
      financeRepository.listJournalEntries(),
      query,
      (je, q) =>
        je.entryNumber.toLowerCase().includes(q) ||
        je.memo.toLowerCase().includes(q),
      (je) => je.status
    );
  },

  createJournalEntry(input: CreateJournalEntryInput): JournalEntry {
    const totalDebit = input.lines.reduce((s, l) => s + l.debit, 0);
    const totalCredit = input.lines.reduce((s, l) => s + l.credit, 0);
    if (Math.abs(totalDebit - totalCredit) > 0.001) {
      throw new AppError(
        400,
        "UNBALANCED_JOURNAL_ENTRY",
        "Journal entry debits must equal credits"
      );
    }

    const current = financeRepository.listJournalEntries();
    const entry: JournalEntry = {
      id: `je-${Date.now()}`,
      entryNumber: `JE-2026-${3046 + current.length}`,
      date: new Date().toISOString().slice(0, 10),
      memo: input.memo,
      sourceModule: input.sourceModule,
      status: input.status,
      lines: input.lines,
    };

    return financeRepository.createJournalEntry(entry);
  },

  listPeriods(): FinancialPeriod[] {
    return financeRepository.listPeriods();
  },

  togglePeriodLock(periodId: string): FinancialPeriod {
    const period = financeRepository.findPeriodById(periodId);
    if (!period) {
      throw new AppError(404, "PERIOD_NOT_FOUND", `Period ${periodId} not found`);
    }
    period.status =
      period.status === "Open"
        ? "Soft-Closed"
        : period.status === "Soft-Closed"
        ? "Locked"
        : "Open";
    period.closedBy = "Claire Sterling";
    return period;
  },
};
