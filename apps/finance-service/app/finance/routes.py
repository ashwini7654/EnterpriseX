from fastapi import APIRouter, HTTPException
from app.finance.schemas import (
    ExportRequest,
    JournalEntryRequest,
    ReconciliationInput,
    TaxCalculationRequest,
)
from app.finance.journal import JournalValidationError, validate_journal_entry
from app.finance.tax import calculate_taxes
from app.finance.reconciliation import reconcile_transactions
from app.finance.exports import generate_export

router = APIRouter(prefix="/api/v1/finance", tags=["finance"])


@router.post("/journal/validate")
def validate_journal(payload: JournalEntryRequest) -> dict[str, object]:
    try:
        result = validate_journal_entry(payload)
        return {"success": True, "data": result}
    except JournalValidationError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.post("/tax/calculate")
def calculate_tax(payload: TaxCalculationRequest) -> dict[str, object]:
    return {"success": True, "data": calculate_taxes(payload)}


@router.post("/reconcile")
def reconcile(payload: ReconciliationInput) -> dict[str, object]:
    return {"success": True, "data": reconcile_transactions(payload)}


@router.post("/export")
def export_report(payload: ExportRequest) -> dict[str, object]:
    return {"success": True, "data": generate_export(payload)}
