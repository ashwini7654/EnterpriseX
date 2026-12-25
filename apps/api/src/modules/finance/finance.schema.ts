import { z } from "zod";

export const journalLineSchema = z.object({
  accountCode: z.string().min(2, "Account code is required"),
  accountName: z.string().min(2, "Account name is required"),
  debit: z.number().min(0, "Debit must be >= 0"),
  credit: z.number().min(0, "Credit must be >= 0"),
});

export const createJournalEntrySchema = z
  .object({
    memo: z.string().min(3, "Memo is required"),
    sourceModule: z
      .enum(["Procurement", "Sales", "Inventory", "Manual GL"])
      .default("Manual GL"),
    status: z.enum(["Draft", "Posted"]).default("Posted"),
    lines: z.array(journalLineSchema).min(2, "At least two journal lines are required"),
  })
  .superRefine((data, ctx) => {
    const totalDebit = data.lines.reduce((s, l) => s + l.debit, 0);
    const totalCredit = data.lines.reduce((s, l) => s + l.credit, 0);
    if (totalDebit <= 0 || Math.abs(totalDebit - totalCredit) > 0.001) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `Journal entry must be balanced (debits=${totalDebit}, credits=${totalCredit})`,
        path: ["lines"],
      });
    }
  });

export type CreateJournalEntryInput = z.infer<typeof createJournalEntrySchema>;
