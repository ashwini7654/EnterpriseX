from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)


def test_finance_and_sales_analytics() -> None:
    fin = client.get("/api/v1/analytics/finance")
    assert fin.status_code == 200
    fin_data = fin.json()
    assert fin_data["gross_margin_pct"] == 45.69
    assert fin_data["net_cash_flow"] == 590000.0
    assert fin_data["ar_aging"]["days_0_30"] == 680000.0

    sales = client.get("/api/v1/analytics/sales")
    assert sales.status_code == 200
    assert sales.json()["order_fulfillment_rate_pct"] == 91.5


def test_inventory_and_procurement_analytics_with_warehouse_filter() -> None:
    inv_all = client.get("/api/v1/analytics/inventory")
    assert inv_all.status_code == 200
    assert inv_all.json()["warehouse_count"] == 3

    inv_nyc = client.get("/api/v1/analytics/inventory?warehouse=WH-NYC-01")
    assert inv_nyc.status_code == 200
    assert inv_nyc.json()["warehouse_count"] == 1
    assert inv_nyc.json()["total_valuation"] == 1845000.0

    proc = client.get("/api/v1/analytics/procurement?warehouse=WH-NYC-01")
    assert proc.status_code == 200
    assert proc.json()["open_po_count"] == 2


def test_consolidated_report_and_invalid_filters() -> None:
    ok = client.get("/api/v1/analytics/consolidated?organization_id=ENTX-HQ&start_date=2026-01-01&end_date=2026-12-31")
    assert ok.status_code == 200
    body = ok.json()
    assert body["organization_id"] == "ENTX-HQ"
    assert "finance" in body and "inventory" in body and "procurement" in body and "sales" in body

    bad_dates = client.get("/api/v1/analytics/consolidated?start_date=2026-12-31&end_date=2026-01-01")
    assert bad_dates.status_code == 400
    assert "start_date cannot be after end_date" in bad_dates.json()["detail"]

    bad_wh = client.get("/api/v1/analytics/inventory?warehouse=WH-INVALID")
    assert bad_wh.status_code == 400
    assert "Unknown warehouse" in bad_wh.json()["detail"]
