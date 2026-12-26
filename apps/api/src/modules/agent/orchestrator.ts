import { randomUUID } from "crypto";
import { env } from "../../config/env";
import { AppError } from "../../middleware/errorHandler";
import { ErpRoleKey } from "../auth/rbac";
import { financeRepository } from "../finance/finance.repository";
import { AgentCheckpoint, agentCheckpointStore } from "./checkpoint";
import { DEFAULT_MAX_ITERATIONS } from "./graph";
import { executeAgentTool } from "./tools";

export interface StartAgentRunInput {
  idempotencyKey: string;
  tenantId: string;
  poNumber: string;
  invoiceAmount?: number;
  role: ErpRoleKey;
  maxIterations?: number;
  aiEnabledOverride?: boolean;
}

export class AgentWorkflowOrchestrator {
  async startRun(input: StartAgentRunInput): Promise<{ checkpoint: AgentCheckpoint; deduplicated: boolean }> {
    const isAiEnabled = input.aiEnabledOverride ?? env.AI_ENABLED;
    if (!isAiEnabled) {
      throw new AppError(
        503,
        "AI_DISABLED",
        "Agentic AI orchestrator is disabled by feature flag. Manual P2P workflow endpoints remain operational."
      );
    }

    const existing = agentCheckpointStore.findByIdempotency(
      input.tenantId,
      input.idempotencyKey
    );
    if (existing) {
      return { checkpoint: existing, deduplicated: true };
    }

    const maxIter = input.maxIterations ?? DEFAULT_MAX_ITERATIONS;
    const cp: AgentCheckpoint = {
      runId: `agt-${randomUUID().slice(0, 8)}`,
      idempotencyKey: input.idempotencyKey,
      tenantId: input.tenantId,
      poNumber: input.poNumber,
      amount: 0,
      currentNode: "LOOKUP_PO",
      completedNodes: [],
      iterations: 0,
      status: "awaiting_approval",
      updatedAt: new Date().toISOString(),
    };

    const tick = () => {
      cp.iterations += 1;
      if (cp.iterations > maxIter) {
        cp.currentNode = "ESCALATED";
        cp.status = "escalated";
        cp.error = `Exceeded maxIterations (${maxIter})`;
        agentCheckpointStore.save(cp);
        throw new AppError(422, "MAX_ITERATIONS_EXCEEDED", cp.error);
      }
    };

    // Node 1: LOOKUP_PO
    tick();
    const poData = await executeAgentTool("lookup_po", { poNumber: input.poNumber }, input.role);
    cp.amount = Number(poData.amount);
    cp.completedNodes.push("LOOKUP_PO");
    cp.currentNode = "CHECK_RECEIPT";

    // Node 2: CHECK_RECEIPT
    tick();
    await executeAgentTool("check_receipt", { poNumber: input.poNumber }, input.role);
    cp.completedNodes.push("CHECK_RECEIPT");
    cp.currentNode = "VALIDATE_MATCH";

    // Node 3: VALIDATE_MATCH
    tick();
    const matchRes = await executeAgentTool(
      "validate_invoice_match",
      { poAmount: cp.amount, invoiceAmount: input.invoiceAmount ?? cp.amount },
      input.role
    );
    if (!matchRes.matched) {
      cp.currentNode = "ESCALATED";
      cp.status = "escalated";
      cp.error = "Invoice variance exceeded tolerance";
      agentCheckpointStore.save(cp);
      return { checkpoint: cp, deduplicated: false };
    }
    cp.completedNodes.push("VALIDATE_MATCH");
    cp.currentNode = "DRAFT_JOURNAL";

    // Node 4: DRAFT_JOURNAL
    tick();
    await executeAgentTool(
      "draft_journal_entry",
      { poNumber: input.poNumber, amount: cp.amount },
      input.role
    );
    cp.completedNodes.push("DRAFT_JOURNAL");

    // Node 5: Pause at AWAITING_APPROVAL (HITL gate before consequential posting)
    cp.currentNode = "AWAITING_APPROVAL";
    cp.status = "awaiting_approval";
    agentCheckpointStore.save(cp);

    return { checkpoint: cp, deduplicated: false };
  }

  async approveAndResume(
    runId: string,
    decision: "approved" | "rejected",
    actorId: string,
    role: ErpRoleKey
  ): Promise<AgentCheckpoint> {
    const cp = agentCheckpointStore.get(runId);
    if (!cp) {
      throw new AppError(404, "AGENT_RUN_NOT_FOUND", `Agent run ${runId} not found`);
    }

    if (cp.status === "success" || cp.status === "escalated" || cp.status === "failed") {
      return cp;
    }

    if (decision === "rejected") {
      cp.approval = {
        approvedBy: actorId,
        approvedAt: new Date().toISOString(),
        decision: "rejected",
      };
      cp.currentNode = "ESCALATED";
      cp.status = "escalated";
      agentCheckpointStore.save(cp);
      return cp;
    }

    // Verify tool permission for consequential posting
    await executeAgentTool(
      "propose_posting",
      { poNumber: cp.poNumber, amount: cp.amount },
      role
    );

    cp.approval = {
      approvedBy: actorId,
      approvedAt: new Date().toISOString(),
      decision: "approved",
    };
    cp.completedNodes.push("AWAITING_APPROVAL");
    cp.currentNode = "EXECUTE_POSTING";

    const je = await financeRepository.createJournalEntry({
      id: `je-agt-${Date.now()}`,
      entryNumber: `JE-AGT-${Date.now().toString().slice(-4)}`,
      date: new Date().toISOString().slice(0, 10),
      memo: `Agentic P2P posting for ${cp.poNumber} (Approved by ${actorId})`,
      sourceModule: "Procurement",
      status: "Posted",
      lines: [
        { accountCode: "1300", accountName: "Inventory Valuation", debit: cp.amount, credit: 0 },
        { accountCode: "2100", accountName: "Accounts Payable", debit: 0, credit: cp.amount },
      ],
    });

    cp.postedJournalRef = je.entryNumber;
    cp.completedNodes.push("EXECUTE_POSTING");
    cp.currentNode = "SUCCESS";
    cp.status = "success";
    agentCheckpointStore.save(cp);

    return cp;
  }

  getRun(runId: string): AgentCheckpoint {
    const cp = agentCheckpointStore.get(runId);
    if (!cp) {
      throw new AppError(404, "AGENT_RUN_NOT_FOUND", `Agent run ${runId} not found`);
    }
    return cp;
  }
}

export const agentWorkflowOrchestrator = new AgentWorkflowOrchestrator();
