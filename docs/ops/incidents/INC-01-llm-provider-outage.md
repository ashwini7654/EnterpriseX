# INC-01: LLM Provider Timeout & Outage Playbook

## Scenario
Upstream LLM provider experiences elevated latency (> 8,000 ms) or `502`/`503` outages, causing `POST /api/v1/ai/assist` and `apps/finance-service` retrieval Q&A calls to time out or fall back.

## Detection
- **Prometheus Alert:** `ai_requests_total{fallback="true"}` or `ai_requests_total{status="error"}` exceeds **10%** over 10 minutes.
- **API Logs:** Structured JSON logs show `AI_PROVIDER_TIMEOUT` (`504`) or `AI_PROVIDER_UNAVAILABLE` (`502`) correlated by `requestId`.
- **UI Symptom:** AI Copilot Drawer displays error/degraded banner.

## Immediate Mitigation
1. **Disable AI Feature Flag (Zero Downtime for Core ERP):**
   - Set `AI_ENABLED=false` (and `NEXT_PUBLIC_AI_ENABLED=false` if rolling UI config) or switch `LLM_PROVIDER=mock` in staging.
   - `POST /api/v1/ai/assist` cleanly returns `503 AI_DISABLED`; `apps/finance-service` routes fall back to `enterprisex-fallback-rule-v1`.
2. **Verify Manual ERP Continuity:**
   - Confirm `GET /health` and `GET /ready` return `200`.
   - Confirm Procurement, Inventory, Sales, Finance, and manual P2P Workflows (`POST /api/v1/workflows/p2p`) remain 100% operational.

## Recovery Criteria
- Upstream provider p95 latency < 2,000 ms for 15 consecutive minutes.
- Re-enable `AI_ENABLED=true` and confirm `ai_requests_total{status="success"}` stabilizes with `fallback="false"`.

## Postmortem Actions
- Review timeout/retry budgets (`LLM_TIMEOUT_MS`, `maxRetries`) and verify `tests/test_retrieval.py::test_primary_provider_failure_triggers_graceful_fallback` and `src/test/api.test.ts` remain green.
