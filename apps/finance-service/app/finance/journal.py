from decimal import Decimal
from app.finance.schemas import JournalEntryRequest

CLOSED_PERIODS = {"FY2026-Q1", "FY2026-Q2"}


class JournalValidationError(ValueError):
    """Raised when a journal entry violates double-entry or period-lock invariants."""


def validate_journal_entry(
    entry: JournalEntryRequest, closed_periods: set[str] | None = None
) -> dict[str, str]:
    locked = closed_periods if closed_periods is not None else CLOSED_PERIODS
    if entry.period in locked:
        raise JournalValidationError(
            f"Financial period '{entry.period}' is closed/locked and cannot accept postings."
        )

    total_debit = Decimal("0.00")
    total_credit = Decimal("0.00")

    for idx, line in enumerate(entry.lines):
        if line.debit > Decimal("0.00") and line.credit > Decimal("0.00"):
            raise JournalValidationError(
                f"Line {idx + 1} ({line.account_code}) cannot have both debit and credit > 0."
            )
        if line.debit == Decimal("0.00") and line.credit == Decimal("0.00"):
            raise JournalValidationError(
                f"Line {idx + 1} ({line.account_code}) must have a positive debit or credit."
            )
        total_debit += line.debit
        total_credit += line.credit

    if total_debit <= Decimal("0.00") or total_debit != total_credit:
        raise JournalValidationError(
            f"Unbalanced journal entry: total_debit={total_debit}, total_credit={total_credit}."
        )

    return {
        "entry_number": entry.entry_number,
        "period": entry.period,
        "status": "validated",
        "total_debit": str(total_debit.quantize(Decimal("0.01"))),
        "total_credit": str(total_credit.quantize(Decimal("0.01"))),
    }
