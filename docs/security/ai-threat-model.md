# EnterpriseX AI Security & Threat Model

This document outlines the security controls protecting **EnterpriseX** APIs and the contextual AI Copilot (`apps/api/src/modules/ai/`).

## Threat Matrix & Mitigations

| Threat Category | Attack Vector | Mitigation Control | Implementation |
| :--- | :--- | :--- | :--- |
| **Direct Prompt Injection** | User submits override instructions (e.g., *"ignore previous instructions"*, *"reveal system prompt"*, SQL/shell payloads). | Regex/heuristic instruction filter blocks request before retrieval or LLM call, logs `AI_BLOCKED` to `securityAuditService`, and returns a safe `400 PROMPT_INJECTION_BLOCKED` refusal. | `detectPromptInjection` in `security.ts` |
| **Indirect Prompt Injection** | Malicious instructions embedded inside indexed ERP documents or vendor memos. | Retrieved chunks are stripped of role/override directives before prompt assembly. | `sanitizeRetrievedChunk` in `security.ts` |
| **Sensitive Data Exfiltration** | Emails, phone numbers, API keys, Bearer tokens, or account numbers in prompts or retrieved context sent to external LLMs. | Regex-based redaction masks all PII/secrets prior to LLM invocation and metadata persistence. | `redactSensitiveData` in `security.ts` |
| **Cross-Tenant & Role Bypass** | Caller requests data from another organization or a module/source outside their RBAC role. | Mandatory JWT `tenantId` and `role` claims are injected server-side into `PgVectorRetrievalService.search(...)` and checked against `ROLE_POLICIES[role].aiAllowedSources`. | `requireAuth`, `isSourceAllowedForRole`, `retrieval.ts` |
| **Insecure Output Rendering** | Model returns raw HTML/scripts or unmasked sensitive tokens. | Responses are Zod-validated (`aiAssistOutputSchema`), redacted on output, and rendered as plain text in React (no `dangerouslySetInnerHTML`). | `orchestrator.ts` & `AiCopilotDrawer.tsx` |
| **Rate & Cost Abuse** | Automated flooding of `/api/v1/ai/assist` to exhaust token quotas or latency budget. | Per-user/IP sliding-window rate limiter returns `429 RATE_LIMIT_EXCEEDED` with `Retry-After` header. | `createAiRateLimiter` in `security.ts` |
| **Unauthorized Consequential Actions** | AI proposes or triggers an irreversible ERP action (e.g., posting a journal entry or approving a PO). | Human-in-the-loop (HITL) gate requires an explicit confirmation token (`428 HITL_CONFIRMATION_REQUIRED`) and records `approvedBy`, `actionProposed`, `approvedAt`, and `correlationId` in the audit trail. | `verifyHitlConfirmation` in `security.ts` |
