import { Router } from "express";
import { validateRequest } from "../../middleware/validate";
import { createJournalEntrySchema } from "./finance.schema";
import { financeController } from "./finance.controller";

export const financeRouter = Router();

financeRouter.get("/chart-of-accounts", financeController.listAccounts);
financeRouter.get("/journal-entries", financeController.listJournalEntries);
financeRouter.post(
  "/journal-entries",
  validateRequest({ body: createJournalEntrySchema }),
  financeController.createJournalEntry
);
financeRouter.get("/periods", financeController.listPeriods);
financeRouter.patch("/periods/:id/lock", financeController.togglePeriodLock);
