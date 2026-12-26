import { z } from "zod";
import { AppError } from "../../middleware/errorHandler";
import { financeRepository } from "../finance/finance.repository";

const importJournalRowSchema = z.object({
  entryNumber: z.string().min(3),
  memo: z.string().min(2),
  debitAccount: z.string().min(2),
  creditAccount: z.string().min(2),
  amount: z.coerce.number().positive(),
});

export const accountingExportSchema = z.object({
  target: z.enum(["journals", "chart_of_accounts"]),
  format: z.enum(["json", "csv"]).default("json"),
});

export const accountingImportSchema = z.object({
  format: z.enum(["json", "csv"]),
  payload: z.string().min(2),
});

export const accountingIo = {
  async exportData(target: "journals" | "chart_of_accounts", format: "json" | "csv"): Promise<string> {
    if (target === "chart_of_accounts") {
      const accounts = await financeRepository.listAccounts();
      if (format === "json") {
        return JSON.stringify(accounts);
      }
      const header = "code,name,type,balance";
      const rows = accounts.map((a) => `${a.code},"${a.name}",${a.type},${a.balance}`);
      return [header, ...rows].join("\n");
    }

    const entries = await financeRepository.listJournalEntries();
    if (format === "json") {
      return JSON.stringify(entries);
    }
    const header = "entryNumber,date,sourceModule,status,memo";
    const rows = entries.map(
      (e) => `${e.entryNumber},${e.date},${e.sourceModule},${e.status},"${e.memo}"`
    );
    return [header, ...rows].join("\n");
  },

  async importJournals(format: "json" | "csv", rawPayload: string) {
    let rawRows: unknown[] = [];

    if (format === "json") {
      try {
        const parsed = JSON.parse(rawPayload);
        if (!Array.isArray(parsed)) {
          throw new Error("Expected JSON array");
        }
        rawRows = parsed;
      } catch {
        throw new AppError(400, "MALFORMED_IMPORT", "Invalid JSON accounting import payload");
      }
    } else {
      const lines = rawPayload
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);
      if (lines.length < 2) {
        throw new AppError(400, "MALFORMED_IMPORT", "CSV import requires header and at least one row");
      }
      const headers = lines[0].split(",").map((h) => h.trim());
      for (let i = 1; i < lines.length; i++) {
        const cols = lines[i].split(",").map((c) => c.trim());
        if (cols.length !== headers.length) {
          throw new AppError(400, "MALFORMED_IMPORT", `CSV column count mismatch on line ${i + 1}`);
        }
        const obj: Record<string, string> = {};
        headers.forEach((h, idx) => {
          obj[h] = cols[idx];
        });
        rawRows.push(obj);
      }
    }

    // Validate all rows before committing any (all-or-nothing)
    const validated = rawRows.map((row, idx) => {
      const res = importJournalRowSchema.safeParse(row);
      if (!res.success) {
        throw new AppError(
          400,
          "MALFORMED_IMPORT_ROW",
          `Row ${idx + 1} failed validation`,
          res.error.flatten().fieldErrors
        );
      }
      return res.data;
    });

    const created = await Promise.all(
      validated.map((r) =>
        financeRepository.createJournalEntry({
          id: `je-imp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          entryNumber: r.entryNumber,
          date: new Date().toISOString().slice(0, 10),
          memo: r.memo,
          sourceModule: "Manual GL",
          status: "Posted",
          lines: [
            { accountCode: r.debitAccount, accountName: r.debitAccount, debit: r.amount, credit: 0 },
            { accountCode: r.creditAccount, accountName: r.creditAccount, debit: 0, credit: r.amount },
          ],
        })
      )
    );

    return { importedCount: created.length, entries: created };
  },
};
