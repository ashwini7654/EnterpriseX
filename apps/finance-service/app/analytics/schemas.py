from pydantic import BaseModel


class AgingBuckets(BaseModel):
    days_0_30: float
    days_31_60: float
    days_61_90: float
    days_90_plus: float


class FinanceMetrics(BaseModel):
    gross_margin_pct: float
    net_cash_flow: float
    ar_aging: AgingBuckets
    ap_aging: AgingBuckets


class InventoryMetrics(BaseModel):
    total_valuation: float
    turnover_ratio: float
    low_stock_alerts: list[str]
    warehouse_count: int


class ProcurementMetrics(BaseModel):
    total_po_spend: float
    open_po_count: int
    top_vendor_concentration_pct: float
    avg_approval_to_receipt_days: float


class SalesMetrics(BaseModel):
    order_fulfillment_rate_pct: float
    invoiced_revenue: float
    collection_efficiency_pct: float


class ConsolidatedReportResponse(BaseModel):
    organization_id: str
    warehouse_filter: str | None = None
    finance: FinanceMetrics
    inventory: InventoryMetrics
    procurement: ProcurementMetrics
    sales: SalesMetrics
