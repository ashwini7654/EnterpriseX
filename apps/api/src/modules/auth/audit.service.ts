export interface SecurityAuditEntry {
  id: string;
  timestamp: string;
  requestId: string;
  actorId: string;
  actorRole: string;
  tenantId: string;
  eventType: "AUTHZ_DENIED" | "APPROVAL_DECISION" | "AI_BLOCKED" | "AI_HITL_CONFIRMED";
  resource: string;
  outcome: string;
  reason: string;
}

class SecurityAuditService {
  private entries: SecurityAuditEntry[] = [];

  record(entry: Omit<SecurityAuditEntry, "id" | "timestamp">): SecurityAuditEntry {
    const record: SecurityAuditEntry = {
      id: `sec-aud-${Date.now()}-${this.entries.length + 1}`,
      timestamp: new Date().toISOString(),
      ...entry,
    };
    this.entries.unshift(record);
    if (this.entries.length > 500) {
      this.entries.length = 500;
    }
    return record;
  }

  listAll(): SecurityAuditEntry[] {
    return [...this.entries];
  }
}

export const securityAuditService = new SecurityAuditService();
