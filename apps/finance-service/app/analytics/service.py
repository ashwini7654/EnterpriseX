from datetime import date
from app.analytics.schemas import (
    AgingBuckets,
    ConsolidatedReportResponse,
    FinanceMetrics,
    InventoryMetrics,
    ProcurementMetrics,
    SalesMetrics,
)

WAREHOUSE_DATA = {
    "WH-NYC-01": {"valuation": 1845000.0, "alerts": ["SKU-1042 (4 units below safety stock)"]},
    "WH-FRA-02": {"valuation": 1290400.0, "alerts": ["SKU-2201 (Lead time > 14d)"]},
    "WH-SIN-03": {"valuation": 912000.0, "alerts": []},
}


def validate_filters(
    start_date: str | None, end_date: str | None, warehouse: str | None
) -> None:
    if start_date and end_date:
        s = date.fromisoformat(start_date)
        e = date.fromisoformat(end_date)
        if s > e:
            raise ValueError("start_date cannot be after end_date")
    elif start_date:
        date.fromisoformat(start_date)
    elif end_date:
        date.fromisoformat(end_date)

    if warehouse and warehouse not in WAREHOUSE_DATA:
        raise ValueError(f"Unknown warehouse code: {warehouse}")


def compute_finance_metrics() -> FinanceMetrics:
    revenue = 3480000.0
    cogs = 1890000.0
    gross_margin_pct = round(((revenue - cogs) / revenue) * 100, 2)
    net_cash_flow = 590000.0

    return FinanceMetrics(
        gross_margin_pct=gross_margin_pct,
        net_cash_flow=net_cash_flow,
        ar_aging=AgingBuckets(
            days_0_30=680000.0,
            days_31_60=265000.0,
            days_61_90=115000.0,
            days_90_plus=65000.0,
        ),
        ap_aging=AgingBuckets(
            days_0_30=420000.0,
            days_31_60=142400.0,
            days_61_90=55000.0,
            days_90_plus=25000.0,
        ),
    )


def compute_inventory_metrics(warehouse: str | None = None) -> InventoryMetrics:
    if warehouse:
        wh = WAREHOUSE_DATA[warehouse]
        total_val = wh["valuation"]
        alerts = list(wh["alerts"])
        wh_count = 1
    else:
        total_val = sum(w["valuation"] for w in WAREHOUSE_DATA.values())
        alerts = [a for w in WAREHOUSE_DATA.values() for a in w["alerts"]]
        wh_count = len(WAREHOUSE_DATA)

    cogs = 1890000.0
    turnover_ratio = round(cogs / total_val, 2) if total_val > 0 else 0.0

    return InventoryMetrics(
        total_valuation=total_val,
        turnover_ratio=turnover_ratio,
        low_stock_alerts=alerts,
        warehouse_count=wh_count,
    )


def compute_procurement_metrics(warehouse: str | None = None) -> ProcurementMetrics:
    scale = 0.45 if warehouse else 1.0
    return ProcurementMetrics(
        total_po_spend=round(120500.0 * scale, 2),
        open_po_count=2 if warehouse else 4,
        top_vendor_concentration_pct=41.2,
        avg_approval_to_receipt_days=5.4,
    )


def compute_sales_metrics() -> SalesMetrics:
    invoiced = 190550.0
    collected = 148400.0
    return SalesMetrics(
        order_fulfillment_rate_pct=91.5,
        invoiced_revenue=invoiced,
        collection_efficiency_pct=round((collected / invoiced) * 100, 2),
    )


def compute_consolidated_report(
    organization_id: str = "ENTX-HQ",
    warehouse: str | None = None,
    start_date: str | None = None,
    end_date: str | None = None,
) -> ConsolidatedReportResponse:
    validate_filters(start_date, end_date, warehouse)
    return ConsolidatedReportResponse(
        organization_id=organization_id,
        warehouse_filter=warehouse,
        finance=compute_finance_metrics(),
        inventory=compute_inventory_metrics(warehouse),
        procurement=compute_procurement_metrics(warehouse),
        sales=compute_sales_metrics(),
    )
