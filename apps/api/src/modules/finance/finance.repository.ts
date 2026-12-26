import { dbManager, DEFAULT_ORG_ID } from "../../db/client";
import { AppError } from "../../middleware/errorHandler";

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

  async listAccounts(organizationId = DEFAULT_ORG_ID): Promise<AccountNode[]> {
    if (!dbManager.isConfigured()) {
      return [...this.accounts];
    }
    const pool = dbManager.getPool();
    const { rows } = await pool.query<{
      code: string;
      name: string;
      account_type: AccountNode["type"];
      parent_code: string | null;
      balance: string;
    }>(
      `SELECT coa.code, coa.name, coa.account_type, parent.code AS parent_code,
              COALESCE(SUM(jl.debit - jl.credit), 0)::text AS balance
       FROM chart_of_accounts coa
       LEFT JOIN chart_of_accounts parent ON parent.id = coa.parent_account_id
       LEFT JOIN journal_entry_lines jl ON jl.account_id = coa.id
       WHERE coa.organization_id = $1 AND coa.is_active = TRUE
       GROUP BY coa.id, parent.code
       ORDER BY coa.code ASC`,
      [organizationId]
    );
    return rows.map((r) => ({
      code: r.code,
      name: r.name,
      type: r.account_type,
      balance: Number(r.balance),
      parentCode: r.parent_code ?? undefined,
    }));
  }

  async listJournalEntries(organizationId = DEFAULT_ORG_ID): Promise<JournalEntry[]> {
    if (!dbManager.isConfigured()) {
      return [...this.journalEntries];
    }
    const pool = dbManager.getPool();
    const { rows: jeRows } = await pool.query<{
      id: string;
      entry_number: string;
      created_at: Date;
      memo: string;
      source_module: JournalEntry["sourceModule"];
      status: JournalEntry["status"];
    }>(
      `SELECT id::text, entry_number, created_at, memo, source_module, status
       FROM journal_entries
       WHERE organization_id = $1
       ORDER BY created_at DESC`,
      [organizationId]
    );
    if (jeRows.length === 0) return [];

    const jeIds = jeRows.map((j) => j.id);
    const { rows: lineRows } = await pool.query<{
      journal_entry_id: string;
      account_code: string;
      account_name: string;
      debit: string;
      credit: string;
    }>(
      `SELECT jl.journal_entry_id::text, coa.code AS account_code, coa.name AS account_name,
              jl.debit::text, jl.credit::text
       FROM journal_entry_lines jl
       JOIN chart_of_accounts coa ON coa.id = jl.account_id
       WHERE jl.journal_entry_id = ANY($1::uuid[])`,
      [jeIds]
    );

    const linesByJe = new Map<string, JournalEntryLine[]>();
    for (const l of lineRows) {
      const list = linesByJe.get(l.journal_entry_id) ?? [];
      list.push({
        accountCode: l.account_code,
        accountName: l.account_name,
        debit: Number(l.debit),
        credit: Number(l.credit),
      });
      linesByJe.set(l.journal_entry_id, list);
    }

    return jeRows.map((j) => ({
      id: j.id,
      entryNumber: j.entry_number,
      date: new Date(j.created_at).toISOString().slice(0, 10),
      memo: j.memo,
      sourceModule: j.source_module,
      status: j.status,
      lines: linesByJe.get(j.id) ?? [],
    }));
  }

  async createJournalEntry(
    entry: JournalEntry,
    organizationId = DEFAULT_ORG_ID,
    idempotencyKey?: string
  ): Promise<JournalEntry> {
    if (!dbManager.isConfigured()) {
      this.journalEntries.unshift(entry);
      return entry;
    }

    return dbManager.withTransaction(async (tx) => {
      const periodRes = await tx.query<{ id: string; status: string }>(
        `SELECT id::text, status
         FROM financial_periods
         WHERE organization_id = $1
         ORDER BY CASE WHEN status = 'Open' THEN 0 WHEN status = 'Soft-Closed' THEN 1 ELSE 2 END, end_date DESC
         LIMIT 1
         FOR UPDATE`,
        [organizationId]
      );
      if (!periodRes.rows[0]) {
        throw new AppError(400, "NO_FINANCIAL_PERIOD", "No financial period exists for organization");
      }
      if (periodRes.rows[0].status === "Locked") {
        throw new AppError(409, "PERIOD_LOCKED", "Cannot post journal entry to a Locked financial period");
      }

      const idemKey = idempotencyKey ?? `je:${entry.entryNumber}`;
      const jeRes = await tx.query<{ id: string }>(
        `INSERT INTO journal_entries
           (organization_id, period_id, entry_number, idempotency_key, memo, source_module, status, posted_at)
         VALUES ($1, $2::uuid, $3, $4, $5, $6, $7::varchar, CASE WHEN $7::text = 'Posted' THEN NOW() ELSE NULL END)
         ON CONFLICT (organization_id, idempotency_key) DO UPDATE SET memo = EXCLUDED.memo
         RETURNING id::text`,
        [
          organizationId,
          periodRes.rows[0].id,
          entry.entryNumber,
          idemKey,
          entry.memo,
          entry.sourceModule,
          entry.status,
        ]
      );

      const jeId = jeRes.rows[0].id;
      for (const line of entry.lines) {
        const acctRes = await tx.query<{ id: string }>(
          `SELECT id::text FROM chart_of_accounts
           WHERE organization_id = $1 AND code = $2
           LIMIT 1`,
          [organizationId, line.accountCode]
        );
        if (!acctRes.rows[0]) {
          throw new AppError(400, "ACCOUNT_NOT_FOUND", `Account code ${line.accountCode} not found`);
        }
        await tx.query(
          `INSERT INTO journal_entry_lines (journal_entry_id, account_id, debit, credit)
           VALUES ($1::uuid, $2::uuid, $3, $4)`,
          [jeId, acctRes.rows[0].id, line.debit, line.credit]
        );
      }

      return { ...entry, id: jeId };
    });
  }

  async listPeriods(organizationId = DEFAULT_ORG_ID): Promise<FinancialPeriod[]> {
    if (!dbManager.isConfigured()) {
      return [...this.periods];
    }
    const pool = dbManager.getPool();
    const { rows } = await pool.query<{
      id: string;
      name: string;
      start_date: Date;
      end_date: Date;
      status: FinancialPeriod["status"];
      closed_by_name: string | null;
    }>(
      `SELECT fp.id::text, fp.name, fp.start_date, fp.end_date, fp.status, u.full_name AS closed_by_name
       FROM financial_periods fp
       LEFT JOIN users u ON u.id = fp.closed_by
       WHERE fp.organization_id = $1
       ORDER BY fp.start_date ASC`,
      [organizationId]
    );
    return rows.map((r) => ({
      id: r.id,
      name: r.name,
      startDate: new Date(r.start_date).toISOString().slice(0, 10),
      endDate: new Date(r.end_date).toISOString().slice(0, 10),
      status: r.status,
      closedBy: r.closed_by_name ?? undefined,
    }));
  }

  async togglePeriodLock(periodId: string, organizationId = DEFAULT_ORG_ID): Promise<FinancialPeriod> {
    if (!dbManager.isConfigured()) {
      const period = this.periods.find((p) => p.id === periodId);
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
    }

    return dbManager.withTransaction(async (tx) => {
      const { rows } = await tx.query<{
        id: string;
        name: string;
        start_date: Date;
        end_date: Date;
        status: FinancialPeriod["status"];
      }>(
        `SELECT id::text, name, start_date, end_date, status
         FROM financial_periods
         WHERE organization_id = $1 AND (id::text = $2 OR name = $2)
         FOR UPDATE`,
        [organizationId, periodId]
      );
      if (!rows[0]) {
        throw new AppError(404, "PERIOD_NOT_FOUND", `Period ${periodId} not found`);
      }
      const nextStatus: FinancialPeriod["status"] =
        rows[0].status === "Open"
          ? "Soft-Closed"
          : rows[0].status === "Soft-Closed"
          ? "Locked"
          : "Open";

      await tx.query(
        `UPDATE financial_periods
         SET status = $1, closed_at = CASE WHEN $1 = 'Open' THEN NULL ELSE NOW() END
         WHERE id = $2::uuid`,
        [nextStatus, rows[0].id]
      );

      return {
        id: rows[0].id,
        name: rows[0].name,
        startDate: new Date(rows[0].start_date).toISOString().slice(0, 10),
        endDate: new Date(rows[0].end_date).toISOString().slice(0, 10),
        status: nextStatus,
        closedBy: "Claire Sterling",
      };
    });
  }
}

export const financeRepository = new FinanceRepository();
