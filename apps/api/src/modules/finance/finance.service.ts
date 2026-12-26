import { AppError } from "../../middleware/errorHandler";
import { paginateAndFilter, PaginationQuery } from "../../lib/pagination";
import { CreateJournalEntryInput } from "./finance.schema";
import {
  FinancialPeriod,
  financeRepository,
  JournalEntry,
} from "./finance.repository";

export const financeService = {
  async listAccounts(query: Partial<PaginationQuery>) {
    const accounts = await financeRepository.listAccounts();
    return paginateAndFilter(
      accounts,
      query,
      (a, q) =>
        a.code.toLowerCase().includes(q) || a.name.toLowerCase().includes(q),
      (a) => a.type
    );
  },

  async listJournalEntries(query: Partial<PaginationQuery>) {
    const entries = await financeRepository.listJournalEntries();
    return paginateAndFilter(
      entries,
      query,
      (je, q) =>
        je.entryNumber.toLowerCase().includes(q) ||
        je.memo.toLowerCase().includes(q),
      (je) => je.status
    );
  },

  async createJournalEntry(input: CreateJournalEntryInput): Promise<JournalEntry> {
    const totalDebit = input.lines.reduce((s, l) => s + l.debit, 0);
    const totalCredit = input.lines.reduce((s, l) => s + l.credit, 0);
    if (Math.abs(totalDebit - totalCredit) > 0.001) {
      throw new AppError(
        400,
        "UNBALANCED_JOURNAL_ENTRY",
        "Journal entry debits must equal credits"
      );
    }

    const current = await financeRepository.listJournalEntries();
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

  async listPeriods(): Promise<FinancialPeriod[]> {
    return financeRepository.listPeriods();
  },

  async togglePeriodLock(periodId: string): Promise<FinancialPeriod> {
    return financeRepository.togglePeriodLock(periodId);
  },
};
