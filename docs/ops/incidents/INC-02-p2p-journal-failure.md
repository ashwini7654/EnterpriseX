# INC-02: Downstream Journal Posting Failure in P2P Workflow

## Scenario
A Purchase-to-Pay workflow (`POST /api/v1/workflows/p2p/:id/advance`) succeeds through approval, 3-way invoice match, and stock ledger posting (`STOCK_POSTED`), then fails during double-entry journal posting (`JOURNAL_POSTING`).

## Detection
- **Prometheus Alert:** `p2p_workflows_total{state="COMPENSATED"}` > 2 per hour or `http_requests_total{status=~"5.."}` spike on `/api/v1/workflows/*`.
- **Workflow State:** `GET /api/v1/workflows/p2p/:id` reports `state: "COMPENSATED"` with `COMPENSATE_STOCK` in `steps`.

## Verification & Containment
1. **Confirm Compensating Rollback:**
   - Inspect `compensatedActions` on the workflow record (`REVERSED_STOCK:<movementId>`).
   - Query `GET /api/v1/inventory/stock-ledger` to confirm the `+qty` receipt and `-qty` compensating adjustment net to **0** quantity and **\$0.00** valuation impact.
2. **Confirm Ledger Integrity:**
   - Verify `GET /api/v1/finance/journal-entries` has zero unbalanced or orphaned journal rows for the failed `poNumber`.
3. **Verify Idempotency Replay Safety:**
   - Replaying `POST /api/v1/workflows/p2p` with the same `idempotencyKey` returns `deduplicated: true` with zero additional stock or journal side effects.

## Recovery Criteria
- Root cause of ledger failure (e.g., locked financial period or DB connectivity) resolved.
- Re-submit P2P workflow with a fresh `idempotencyKey` and confirm `state: "COMPLETED"`.

## Postmortem Actions
- Run `npm run test:api` (`workflow.test.ts` and `edge-cases.test.ts`) to verify compensation and idempotency invariants remain enforced.
