-- 001_seed_demo.sql
-- Deterministic seed data for EnterpriseX ERP

INSERT INTO organizations (id, code, name, base_currency)
VALUES ('11111111-1111-1111-1111-111111111111', 'ENTX-HQ', 'EnterpriseX Global', 'USD')
ON CONFLICT (code) DO NOTHING;

INSERT INTO branches (id, organization_id, code, name, region)
VALUES ('22222222-2222-2222-2222-222222222221', '11111111-1111-1111-1111-111111111111', 'NA-EAST', 'NA-East (New York)', 'North America')
ON CONFLICT (organization_id, code) DO NOTHING;

INSERT INTO warehouses (id, organization_id, branch_id, code, name, location, capacity_pct, status)
VALUES
  ('33333333-3333-3333-3333-333333333301', '11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222221', 'WH-NYC-01', 'North America East Hub', 'Newark, NJ', 78, 'Operational'),
  ('33333333-3333-3333-3333-333333333302', '11111111-1111-1111-1111-111111111111', NULL, 'WH-FRA-02', 'EMEA Central Fulfillment', 'Frankfurt, DE', 91, 'Near Capacity')
ON CONFLICT (organization_id, code) DO NOTHING;

INSERT INTO roles (name, description, approval_limit)
VALUES
  ('ERP Administrator', 'Full system access and unlimited approval authority', NULL),
  ('Finance Officer', 'General ledger, invoicing, periods, and approvals up to $50k', 50000.00),
  ('Department Manager', 'Operational oversight and approvals up to $25k', 25000.00),
  ('Procurement Officer', 'Vendor onboarding, PO creation, and receiving', 0.00),
  ('Warehouse Operator', 'Goods receiving and stock ledger adjustments', 0.00),
  ('Sales User', 'Sales orders, customer invoicing, and collections', 0.00)
ON CONFLICT (name) DO NOTHING;

INSERT INTO chart_of_accounts (organization_id, code, name, account_type)
VALUES
  ('11111111-1111-1111-1111-111111111111', '1100', 'Cash & Cash Equivalents', 'Asset'),
  ('11111111-1111-1111-1111-111111111111', '1200', 'Accounts Receivable', 'Asset'),
  ('11111111-1111-1111-1111-111111111111', '1300', 'Inventory Valuation', 'Asset'),
  ('11111111-1111-1111-1111-111111111111', '2100', 'Accounts Payable', 'Liability'),
  ('11111111-1111-1111-1111-111111111111', '4000', 'Operating Revenue', 'Revenue'),
  ('11111111-1111-1111-1111-111111111111', '5000', 'Cost of Goods Sold', 'Expense')
ON CONFLICT (organization_id, code) DO NOTHING;

INSERT INTO financial_periods (organization_id, name, start_date, end_date, status)
VALUES
  ('11111111-1111-1111-1111-111111111111', 'FY2026 - Q3', '2026-07-01', '2026-09-30', 'Soft-Closed'),
  ('11111111-1111-1111-1111-111111111111', 'FY2026 - Q4', '2026-10-01', '2026-12-31', 'Open')
ON CONFLICT (organization_id, name) DO NOTHING;
