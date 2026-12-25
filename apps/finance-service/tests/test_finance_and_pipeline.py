from decimal import Decimal
from fastapi.testclient import TestClient
from app.main import app
from app.finance.journal import JournalValidationError, validate_journal_entry
from app.finance.schemas import (
    ExportRequest,
    JournalEntryRequest,
    JournalLineInput,
    LedgerTx,
    ReconciliationInput,
    StatementTx,
    TaxCalculationRequest,
    TaxRule,
)
from app.finance.tax import calculate_taxes
from app.finance.reconciliation import reconcile_transactions
from app.finance.exports import generate_export
from app.pipeline.runner import KnowledgePipelineRunner, TransientThrottleError

client = TestClient(app)


def test_health_and_readiness() -> None:
    h = client.get("/health")
    assert h.status_code == 200
    assert h.json()["status"] == "ok"

    r = client.get("/ready")
    assert r.status_code == 200
    assert r.json()["status"] == "ready"


def test_journal_validation_balanced_unbalanced_and_closed_period() -> None:
    balanced = JournalEntryRequest(
        entry_number="JE-2026-101",
        period="FY2026-Q4",
        memo="Balanced sales receipt",
        lines=[
            JournalLineInput(account_code="1100", account_name="Cash", debit=Decimal("500.00")),
            JournalLineInput(account_code="1200", account_name="AR", credit=Decimal("500.00")),
        ],
    )
    res = validate_journal_entry(balanced)
    assert res["status"] == "validated"
    assert res["total_debit"] == "500.00"

    # Unbalanced
    unbalanced = JournalEntryRequest(
        entry_number="JE-2026-102",
        period="FY2026-Q4",
        memo="Unbalanced test",
        lines=[
            JournalLineInput(account_code="1100", account_name="Cash", debit=Decimal("500.00")),
            JournalLineInput(account_code="1200", account_name="AR", credit=Decimal("400.00")),
        ],
    )
    try:
        validate_journal_entry(unbalanced)
        assert False, "Expected JournalValidationError"
    except JournalValidationError as exc:
        assert "Unbalanced" in str(exc)

    # Closed period via API
    closed_res = client.post(
        "/api/v1/finance/journal/validate",
        json={
            "entry_number": "JE-2026-103",
            "period": "FY2026-Q1",
            "memo": "Attempt closed period posting",
            "lines": [
                {"account_code": "1100", "account_name": "Cash", "debit": "100.00", "credit": "0.00"},
                {"account_code": "1200", "account_name": "AR", "debit": "0.00", "credit": "100.00"},
            ],
        },
    )
    assert closed_res.status_code == 400
    assert "closed/locked" in closed_res.json()["detail"]


def test_tax_calculations_exclusive_inclusive_and_zero_rated() -> None:
    excl = calculate_taxes(
        TaxCalculationRequest(
            amount=Decimal("100.00"),
            rules=[
                TaxRule(code="STATE", rate=Decimal("0.0625"), inclusive=False),
                TaxRule(code="CITY", rate=Decimal("0.02"), inclusive=False),
            ],
        )
    )
    assert excl["net_amount"] == "100.00"
    assert excl["total_tax"] == "8.25"
    assert excl["gross_amount"] == "108.25"

    incl = calculate_taxes(
        TaxCalculationRequest(
            amount=Decimal("110.00"),
            rules=[TaxRule(code="VAT", rate=Decimal("0.10"), inclusive=True)],
        )
    )
    assert incl["net_amount"] == "100.00"
    assert incl["total_tax"] == "10.00"
    assert incl["gross_amount"] == "110.00"

    zero = calculate_taxes(
        TaxCalculationRequest(
            amount=Decimal("250.00"),
            rules=[TaxRule(code="EXEMPT", rate=Decimal("0.00"), inclusive=False)],
        )
    )
    assert zero["total_tax"] == "0.00"
    assert zero["gross_amount"] == "250.00"


def test_reconciliation_exact_variance_and_duplicates() -> None:
    payload = ReconciliationInput(
        ledger_transactions=[
            LedgerTx(tx_id="l1", date="2026-12-20", reference="REF-1", amount=Decimal("1000.00")),
            LedgerTx(tx_id="l2", date="2026-12-21", reference="REF-2", amount=Decimal("500.00")),
            LedgerTx(tx_id="l3", date="2026-12-22", reference="REF-DUP", amount=Decimal("200.00")),
            LedgerTx(tx_id="l4", date="2026-12-22", reference="REF-DUP", amount=Decimal("200.00")),
        ],
        statement_transactions=[
            StatementTx(stmt_id="s1", date="2026-12-20", reference="REF-1", amount=Decimal("1000.00")),
            StatementTx(stmt_id="s2", date="2026-12-21", reference="REF-2", amount=Decimal("495.00")),
            StatementTx(stmt_id="s3", date="2026-12-22", reference="REF-DUP", amount=Decimal("200.00")),
            StatementTx(stmt_id="s4", date="2026-12-23", reference="REF-ONLY-STMT", amount=Decimal("50.00")),
        ],
    )
    res = reconcile_transactions(payload)
    assert res["matched_count"] == 3
    assert len(res["variances"]) == 1
    assert res["variances"][0]["reference"] == "REF-2"
    assert res["duplicate_ledger_refs"] == ["REF-DUP"]
    assert res["unmatched_statement"] == ["REF-ONLY-STMT"]


def test_deterministic_csv_and_json_exports() -> None:
    rows = [{"account": "1100", "balance": 2840000}, {"account": "2100", "balance": 642400}]
    csv_a = generate_export(ExportRequest(report_type="trial_balance", format="csv", rows=rows))
    csv_b = generate_export(ExportRequest(report_type="trial_balance", format="csv", rows=rows))
    assert csv_a["content"] == csv_b["content"]
    assert "account,balance\n1100,2840000\n2100,642400\n" == csv_a["content"]

    json_exp = generate_export(ExportRequest(report_type="trial_balance", format="json", rows=rows))
    assert '"report_type": "trial_balance"' in json_exp["content"]


def test_pipeline_deduplication_malformed_retry_and_api_endpoints() -> None:
    runner = KnowledgePipelineRunner()
    attempts = {"po-1": 0}

    def flaky_hook(doc):
        if doc.source_id == "po-1":
            attempts["po-1"] += 1
            if attempts["po-1"] == 1:
                raise TransientThrottleError("429 simulated throttle")

    records = [
        {
            "tenant_id": "tenant-alpha",
            "source_type": "purchase_order",
            "source_id": "po-1",
            "source_ref": "PO-2026-0841",
            "content": "CNC Machined Aluminum Chassis order $29,800.",
            "allowed_roles": ["Finance Officer"],
        },
        {
            "tenant_id": "tenant-alpha",
            "source_type": "invoice",
            "source_id": "inv-bad",
            "source_ref": "INV-BAD",
            "content": "   ",  # malformed empty content
        },
    ]

    m1 = runner.run_batch(records, max_retries=2, base_backoff_sec=0.001, process_hook=flaky_hook)
    assert m1.processed == 1
    assert m1.failed == 1
    assert m1.retries_executed == 1

    # Re-running same valid record skips via content_hash deduplication
    m2 = runner.run_batch([records[0]])
    assert m2.processed == 0
    assert m2.skipped == 1

    # FastAPI pipeline endpoints
    run_res = client.post("/api/v1/pipeline/run")
    assert run_res.status_code == 200
    assert run_res.json()["data"]["processed"] == 3

    status_res = client.get("/api/v1/pipeline/status")
    assert status_res.status_code == 200
    assert status_res.json()["data"]["total_chunks_indexed"] >= 3
