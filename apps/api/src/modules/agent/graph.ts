export type AgentNodeId =
  | "LOOKUP_PO"
  | "CHECK_RECEIPT"
  | "VALIDATE_MATCH"
  | "DRAFT_JOURNAL"
  | "AWAITING_APPROVAL"
  | "EXECUTE_POSTING"
  | "SUCCESS"
  | "FAILED"
  | "ESCALATED";

export type AgentTerminalStatus = "success" | "failed" | "escalated" | "awaiting_approval";

export interface AgentTransition {
  from: AgentNodeId;
  to: AgentNodeId;
  condition: string;
}

export const AGENT_STATE_GRAPH: Record<AgentNodeId, AgentNodeId[]> = {
  LOOKUP_PO: ["CHECK_RECEIPT", "FAILED"],
  CHECK_RECEIPT: ["VALIDATE_MATCH", "FAILED"],
  VALIDATE_MATCH: ["DRAFT_JOURNAL", "ESCALATED", "FAILED"],
  DRAFT_JOURNAL: ["AWAITING_APPROVAL", "FAILED"],
  AWAITING_APPROVAL: ["EXECUTE_POSTING", "ESCALATED", "FAILED"],
  EXECUTE_POSTING: ["SUCCESS", "FAILED"],
  SUCCESS: [],
  FAILED: [],
  ESCALATED: [],
};

export const DEFAULT_MAX_ITERATIONS = 10;
