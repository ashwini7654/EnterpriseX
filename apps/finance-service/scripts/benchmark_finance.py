"""Lightweight correctness and timing benchmark for EnterpriseX finance processing."""

import sys
import time
from decimal import Decimal
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.finance.journal import validate_journal_entry
from app.finance.schemas import JournalEntryRequest, JournalLineInput


def run_benchmark(iterations: int = 1000) -> None:
    sample = JournalEntryRequest(
        entry_number="JE-BENCH-001",
        period="FY2026-Q4",
        memo="Benchmark balanced double-entry",
        lines=[
            JournalLineInput(
                account_code="1100",
                account_name="Cash",
                debit=Decimal("1250.50"),
                credit=Decimal("0.00"),
            ),
            JournalLineInput(
                account_code="4000",
                account_name="Revenue",
                debit=Decimal("0.00"),
                credit=Decimal("1250.50"),
            ),
        ],
    )

    start = time.perf_counter()
    for _ in range(iterations):
        result = validate_journal_entry(sample)
        assert result["status"] == "validated"
    elapsed_ms = (time.perf_counter() - start) * 1000

    print(
        f"Validated {iterations} balanced journal entries in {elapsed_ms:.2f} ms "
        f"({elapsed_ms / iterations:.4f} ms/entry)"
    )


if __name__ == "__main__":
    run_benchmark()
