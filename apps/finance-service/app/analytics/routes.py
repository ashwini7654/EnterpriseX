from fastapi import APIRouter, HTTPException, Query
from app.analytics.schemas import (
    ConsolidatedReportResponse,
    FinanceMetrics,
    InventoryMetrics,
    ProcurementMetrics,
    SalesMetrics,
)
from app.analytics.service import (
    compute_consolidated_report,
    compute_finance_metrics,
    compute_inventory_metrics,
    compute_procurement_metrics,
    compute_sales_metrics,
    validate_filters,
)

router = APIRouter(prefix="/api/v1/analytics", tags=["analytics"])


def _check_filters(start_date: str | None, end_date: str | None, warehouse: str | None) -> None:
    try:
        validate_filters(start_date, end_date, warehouse)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.get("/finance", response_model=FinanceMetrics)
def get_finance_analytics(
    start_date: str | None = Query(default=None),
    end_date: str | None = Query(default=None),
) -> FinanceMetrics:
    _check_filters(start_date, end_date, None)
    return compute_finance_metrics()


@router.get("/inventory", response_model=InventoryMetrics)
def get_inventory_analytics(
    warehouse: str | None = Query(default=None),
    start_date: str | None = Query(default=None),
    end_date: str | None = Query(default=None),
) -> InventoryMetrics:
    _check_filters(start_date, end_date, warehouse)
    return compute_inventory_metrics(warehouse)


@router.get("/procurement", response_model=ProcurementMetrics)
def get_procurement_analytics(
    warehouse: str | None = Query(default=None),
    start_date: str | None = Query(default=None),
    end_date: str | None = Query(default=None),
) -> ProcurementMetrics:
    _check_filters(start_date, end_date, warehouse)
    return compute_procurement_metrics(warehouse)


@router.get("/sales", response_model=SalesMetrics)
def get_sales_analytics(
    start_date: str | None = Query(default=None),
    end_date: str | None = Query(default=None),
) -> SalesMetrics:
    _check_filters(start_date, end_date, None)
    return compute_sales_metrics()


@router.get("/consolidated", response_model=ConsolidatedReportResponse)
def get_consolidated_analytics(
    organization_id: str = Query(default="ENTX-HQ"),
    warehouse: str | None = Query(default=None),
    start_date: str | None = Query(default=None),
    end_date: str | None = Query(default=None),
) -> ConsolidatedReportResponse:
    try:
        return compute_consolidated_report(organization_id, warehouse, start_date, end_date)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
