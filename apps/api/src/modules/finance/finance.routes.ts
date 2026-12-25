import { Router } from "express";
import { requireAuth, requirePermission } from "../../middleware/auth";
import { validateRequest } from "../../middleware/validate";
import { createJournalEntrySchema } from "./finance.schema";
import { financeController } from "./finance.controller";

export const financeRouter = Router();

financeRouter.use(requireAuth);

financeRouter.get(
  "/chart-of-accounts",
  requirePermission("finance", "read"),
  financeController.listAccounts
);
financeRouter.get(
  "/journal-entries",
  requirePermission("finance", "read"),
  financeController.listJournalEntries
);
financeRouter.post(
  "/journal-entries",
  requirePermission("finance", "write"),
  validateRequest({ body: createJournalEntrySchema }),
  financeController.createJournalEntry
);
financeRouter.get(
  "/periods",
  requirePermission("finance", "read"),
  financeController.listPeriods
);
financeRouter.patch(
  "/periods/:id/lock",
  requirePermission("finance", "write"),
  financeController.togglePeriodLock
);
