import { AppError } from "../../middleware/errorHandler";
import { paginateAndFilter, PaginationQuery } from "../../lib/pagination";
import { procurementRepository } from "../procurement/procurement.repository";
import { securityAuditService } from "../auth/audit.service";
import { ErpRoleKey, ROLE_POLICIES } from "../auth/rbac";
import { approvalsRepository, ApprovalItem } from "./approvals.repository";
import { ResolveApprovalInput } from "./approvals.schema";

export interface ApprovalActor {
  actorId: string;
  role: ErpRoleKey;
  tenantId: string;
  requestId: string;
}

export const approvalsService = {
  async listApprovals(query: Partial<PaginationQuery>) {
    const items = await approvalsRepository.listAll();
    return paginateAndFilter(
      items,
      query,
      (a, q) =>
        a.reference.toLowerCase().includes(q) ||
        a.summary.toLowerCase().includes(q) ||
        a.requester.toLowerCase().includes(q),
      (a) => a.status
    );
  },

  async resolveApproval(
    id: string,
    input: ResolveApprovalInput,
    actor: ApprovalActor
  ): Promise<ApprovalItem> {
    const item = await approvalsRepository.findById(id);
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

    const policy = ROLE_POLICIES[actor.role];
    const limit = policy ? policy.approvalLimit : 0;

    if (input.decision === "Approved" && limit !== null && item.amount > limit) {
      securityAuditService.record({
        requestId: actor.requestId,
        actorId: actor.actorId,
        actorRole: actor.role,
        tenantId: actor.tenantId,
        eventType: "APPROVAL_DECISION",
        resource: item.reference,
        outcome: "403_LIMIT_EXCEEDED",
        reason: `Approval limit (${limit}) exceeded by amount (${item.amount})`,
      });

      throw new AppError(
        403,
        "APPROVAL_LIMIT_EXCEEDED",
        `Role ${actor.role} approval limit (${limit}) exceeded by amount (${item.amount})`
      );
    }

    const updated = await approvalsRepository.updateStatus(
      id,
      input.decision,
      actor.actorId,
      limit
    );
    if (item.type === "Purchase Order") {
      await procurementRepository.updatePoStatus(item.reference, input.decision);
    }

    securityAuditService.record({
      requestId: actor.requestId,
      actorId: actor.actorId,
      actorRole: actor.role,
      tenantId: actor.tenantId,
      eventType: "APPROVAL_DECISION",
      resource: item.reference,
      outcome: input.decision.toUpperCase(),
      reason: `Resolved ${item.reference} (${item.amount}) as ${input.decision}`,
    });

    return updated;
  },
};
