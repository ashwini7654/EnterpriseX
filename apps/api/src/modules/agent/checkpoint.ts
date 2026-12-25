import { AgentNodeId, AgentTerminalStatus } from "./graph";

export interface AgentApprovalRecord {
  approvedBy: string;
  approvedAt: string;
  decision: "approved" | "rejected";
}

export interface AgentCheckpoint {
  runId: string;
  idempotencyKey: string;
  tenantId: string;
  poNumber: string;
  amount: number;
  currentNode: AgentNodeId;
  completedNodes: AgentNodeId[];
  iterations: number;
  status: AgentTerminalStatus;
  approval?: AgentApprovalRecord;
  postedJournalRef?: string;
  error?: string;
  updatedAt: string;
}

class AgentCheckpointStore {
  private runs = new Map<string, AgentCheckpoint>();
  private idempotencyMap = new Map<string, string>();

  save(cp: AgentCheckpoint): void {
    cp.updatedAt = new Date().toISOString();
    this.runs.set(cp.runId, cp);
    this.idempotencyMap.set(`${cp.tenantId}::${cp.idempotencyKey}`, cp.runId);
  }

  get(runId: string): AgentCheckpoint | undefined {
    return this.runs.get(runId);
  }

  findByIdempotency(tenantId: string, idempotencyKey: string): AgentCheckpoint | undefined {
    const id = this.idempotencyMap.get(`${tenantId}::${idempotencyKey}`);
    return id ? this.runs.get(id) : undefined;
  }
}

export const agentCheckpointStore = new AgentCheckpointStore();
