from collections import Counter
from app.finance.schemas import ReconciliationInput


def reconcile_transactions(payload: ReconciliationInput) -> dict[str, object]:
    matched: list[dict[str, str]] = []
    variances: list[dict[str, str]] = []
    unmatched_ledger: list[str] = []
    unmatched_statement: list[str] = []

    ledger_ref_counts = Counter(tx.reference for tx in payload.ledger_transactions)
    stmt_ref_counts = Counter(tx.reference for tx in payload.statement_transactions)

    duplicate_ledger_refs = sorted(
        [ref for ref, cnt in ledger_ref_counts.items() if cnt > 1]
    )
    duplicate_statement_refs = sorted(
        [ref for ref, cnt in stmt_ref_counts.items() if cnt > 1]
    )

    stmt_by_ref = {tx.reference: tx for tx in payload.statement_transactions}
    matched_stmt_refs: set[str] = set()

    for ltx in payload.ledger_transactions:
        stx = stmt_by_ref.get(ltx.reference)
        if not stx:
            unmatched_ledger.append(ltx.reference)
            continue

        matched_stmt_refs.add(stx.reference)
        if ltx.amount == stx.amount and ltx.date == stx.date:
            matched.append(
                {
                    "reference": ltx.reference,
                    "ledger_id": ltx.tx_id,
                    "statement_id": stx.stmt_id,
                    "amount": str(ltx.amount),
                }
            )
        else:
            variances.append(
                {
                    "reference": ltx.reference,
                    "ledger_amount": str(ltx.amount),
                    "statement_amount": str(stx.amount),
                    "ledger_date": ltx.date,
                    "statement_date": stx.date,
                }
            )

    for stx in payload.statement_transactions:
        if stx.reference not in matched_stmt_refs:
            unmatched_statement.append(stx.reference)

    return {
        "matched_count": len(matched),
        "matched": matched,
        "variances": variances,
        "unmatched_ledger": unmatched_ledger,
        "unmatched_statement": unmatched_statement,
        "duplicate_ledger_refs": duplicate_ledger_refs,
        "duplicate_statement_refs": duplicate_statement_refs,
    }
