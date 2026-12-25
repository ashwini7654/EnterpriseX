from decimal import Decimal
from typing import Literal
from pydantic import BaseModel, Field


class JournalLineInput(BaseModel):
    account_code: str = Field(min_length=2)
    account_name: str = Field(min_length=2)
    debit: Decimal = Field(default=Decimal("0.00"), ge=Decimal("0.00"))
    credit: Decimal = Field(default=Decimal("0.00"), ge=Decimal("0.00"))


class JournalEntryRequest(BaseModel):
    entry_number: str = Field(min_length=3)
    period: str = Field(min_length=2)
    memo: str = Field(min_length=3)
    lines: list[JournalLineInput] = Field(min_length=2)


class TaxRule(BaseModel):
    code: str = Field(min_length=2)
    rate: Decimal = Field(ge=Decimal("0.00"), le=Decimal("1.00"))
    inclusive: bool = False


class TaxCalculationRequest(BaseModel):
    amount: Decimal = Field(ge=Decimal("0.00"))
    rules: list[TaxRule] = Field(min_length=1)


class LedgerTx(BaseModel):
    tx_id: str
    date: str
    reference: str
    amount: Decimal


class StatementTx(BaseModel):
    stmt_id: str
    date: str
    reference: str
    amount: Decimal


class ReconciliationInput(BaseModel):
    ledger_transactions: list[LedgerTx]
    statement_transactions: list[StatementTx]


class ExportRequest(BaseModel):
    report_type: Literal["trial_balance", "tax_summary", "reconciliation"]
    format: Literal["csv", "json"] = "json"
    rows: list[dict[str, str | float | int]] = Field(default_factory=list)
