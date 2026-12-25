# Prompt & Agent Changelog

## `erp-copilot@1.1.0` (Approved)
- **Rationale:** Enforce grounded source citations, strict tenant/RBAC refusal rules, and decision-support disclaimers; set `temperature: 0.0` for deterministic responses.
- **Rollback Target:** `erp-copilot@1.0.0`

### Before (`v1.0.0`) vs. After (`v1.1.0`) Example
- **Query:** `"Summarize pending PO approvals over $10k"`
- **Before (`v1.0.0`):** *"You have some pending purchase orders over $10,000 awaiting review."* (no citations, no approval-limit context)
- **After (`v1.1.0`):** *"Pending Purchase Order Summary: `PO-2026-0841` (\$29,800.00) from Apex Precision Components is awaiting approval. Note that amounts over \$25,000 require Finance Officer or ERP Administrator sign-off. (Decision support only — verify in Approvals queue.)"*

## `agent-p2p@1.0.0` (Approved)
- **Rationale:** Initial versioned state graph (`maxIterations: 10`), HITL pause at `AWAITING_APPROVAL`, and 5 allowlisted P2P tools.
