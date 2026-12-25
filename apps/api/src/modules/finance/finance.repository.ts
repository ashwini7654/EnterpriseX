export interface AccountNode {
  code: string;
  name: string;
  type: "Asset" | "Liability" | "Equity" | "Revenue" | "Expense";
  balance: number;
  parentCode?: string;
}

export interface JournalEntryLine {
  accountCode: string;
  accountName: string;
  debit: number;
  credit: number;
}

export interface JournalEntry {
  id: string;
  entryNumber: string;
  date: string;
  memo: string;
  sourceModule: "Procurement" | "Sales" | "Inventory" | "Manual GL";
  status: "Posted" | "Draft";
  lines: JournalEntryLine[];
}

export interface FinancialPeriod {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
  status: "Open" | "Soft-Closed" | "Locked";
  closedBy?: string;
}

class FinanceRepository {
  private accounts: AccountNode[] = [
    { code: "1000", name: "Current Assets", type: "Asset", balance: 6295400 },
    { code: "1100", name: "Cash & Cash Equivalents", type: "Asset", balance: 2840000, parentCode: "1000" },
    { code: "1200", name: "Accounts Receivable", type: "Asset", balance: 1125000, parentCode: "1000" },
    { code: "1300", name: "Inventory Valuation", type: "Asset", balance: 4047400, parentCode: "1000" },
    { code: "2000", name: "Current Liabilities", type: "Liability", balance: 892400 },
    { code: "2100", name: "Accounts Payable", type: "Liability", balance: 642400, parentCode: "2000" },
    { code: "3000", name: "Retained Earnings", type: "Equity", balance: 4120000 },
    { code: "4000", name: "Operating Revenue", type: "Revenue", balance: 3480000 },
    { code: "5000", name: "Cost of Goods Sold", type: "Expense", balance: 1890000 },
  ];

  private journalEntries: JournalEntry[] = [
    {
      id: "je-1",
      entryNumber: "JE-2026-3045",
      date: "2026-12-23",
      memo: "Customer partial wire settlement INV-2026-5082",
      sourceModule: "Sales",
      status: "Posted",
      lines: [
        { accountCode: "1100", accountName: "Cash & Cash Equivalents", debit: 15000, credit: 0 },
        { accountCode: "1200", accountName: "Accounts Receivable", debit: 0, credit: 15000 },
      ],
    },
    {
      id: "je-2",
      entryNumber: "JE-2026-3044",
      date: "2026-12-22",
      memo: "Inventory receipt GRN-2026-0411 (Kestrel Robotics)",
      sourceModule: "Procurement",
      status: "Posted",
      lines: [
        { accountCode: "1300", accountName: "Inventory Valuation", debit: 49000, credit: 0 },
        { accountCode: "2100", accountName: "Accounts Payable", debit: 0, credit: 49000 },
      ],
    },
  ];

  private periods: FinancialPeriod[] = [
    { id: "p-1", name: "FY2026 - Q1", startDate: "2026-01-01", endDate: "2026-03-31", status: "Locked", closedBy: "Claire Sterling" },
    { id: "p-2", name: "FY2026 - Q2", startDate: "2026-04-01", endDate: "2026-06-30", status: "Locked", closedBy: "Claire Sterling" },
    { id: "p-3", name: "FY2026 - Q3", startDate: "2026-07-01", endDate: "2026-09-30", status: "Soft-Closed", closedBy: "Claire Sterling" },
    { id: "p-4", name: "FY2026 - Q4", startDate: "2026-10-01", endDate: "2026-12-31", status: "Open" },
  ];

  listAccounts(): AccountNode[] {
    return [...this.accounts];
  }

  listJournalEntries(): JournalEntry[] {
    return [...this.journalEntries];
  }

  createJournalEntry(entry: JournalEntry): JournalEntry {
    this.journalEntries.unshift(entry);
    return entry;
  }

  listPeriods(): FinancialPeriod[] {
    return [...this.periods];
  }

  findPeriodById(id: string): FinancialPeriod | undefined {
    return this.periods.find((p) => p.id === id);
  }
}

export const financeRepository = new FinanceRepository();
