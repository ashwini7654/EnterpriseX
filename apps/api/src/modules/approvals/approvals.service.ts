import { AppError } from "../../middleware/errorHandler";
import { paginateAndFilter, PaginationQuery } from "../../lib/pagination";
import { procurementRepository } from "../procurement/procurement.repository";
import { approvalsRepository, ApprovalItem } from "./approvals.repository";
import { ResolveApprovalInput } from "./approvals.schema";

const ROLE_LIMITS: Record<string, number | null> = {
  "ERP Administrator": null,
  "Finance Officer": 50000,
  "Department Manager": 25000,
  "Procurement Officer": 0,
  "Warehouse Operator": 0,
  "Sales User": 0,
};

export const approvalsService = {
  listApprovals(query: Partial<PaginationQuery>) {
    return paginateAndFilter(
      approvalsRepository.listAll(),
      query,
      (a, q) =>
        a.reference.toLowerCase().includes(q) ||
        a.summary.toLowerCase().includes(q) ||
        a.requester.toLowerCase().includes(q),
      (a) => a.status
    );
  },

  resolveApproval(id: string, input: ResolveApprovalInput): ApprovalItem {
    const item = approvalsRepository.findById(id);
    if (!item) {
      throw new AppError(404, "APPROVAL_NOT_FOUND", `Approval item ${id} not found`);
    }
    if (item.status !== "Pending Approval") {
      throw new AppError(
        409,
        "APPROVAL_ALREADY_RESOLVED",
        `Approval ${item.reference} is already ${item.status}`
      );
    }

    const limit = ROLE_LIMITS[input.role] ?? 0;
    if (input.decision === "Approved" && limit !== null && item.amount > limit) {
      throw new AppError(
        403,
        "APPROVAL_LIMIT_EXCEEDED",
        `Role ${input.role} approval limit (${limit}) exceeded by amount (${item.amount})`
      );
    }

    item.status = input.decision;
    if (item.type === "Purchase Order") {
      procurementRepository.updatePoStatus(item.reference, input.decision);
    }
    return item;
  },
};
