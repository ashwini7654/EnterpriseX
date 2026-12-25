-- 003_procurement_inventory_sales.sql
-- Procurement, Inventory Stock Ledger, Sales, Invoicing, Payments, and Approvals

CREATE TABLE IF NOT EXISTS vendors (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  code VARCHAR(32) NOT NULL,
  name VARCHAR(160) NOT NULL,
  category VARCHAR(120) NOT NULL,
  email VARCHAR(255) NOT NULL,
  payment_terms VARCHAR(32) NOT NULL DEFAULT 'Net 30',
  status VARCHAR(32) NOT NULL DEFAULT 'Pending Approval' CHECK (status IN ('Draft', 'Pending Approval', 'Approved', 'Suspended')),
  country VARCHAR(80) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (organization_id, code)
);

CREATE TABLE IF NOT EXISTS items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  sku VARCHAR(48) NOT NULL,
  name VARCHAR(180) NOT NULL,
  unit_cost NUMERIC(14, 2) NOT NULL DEFAULT 0 CHECK (unit_cost >= 0),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (organization_id, sku)
);

CREATE TABLE IF NOT EXISTS purchase_orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  vendor_id UUID NOT NULL REFERENCES vendors(id),
  warehouse_id UUID NOT NULL REFERENCES warehouses(id),
  po_number VARCHAR(48) NOT NULL,
  order_date DATE NOT NULL DEFAULT CURRENT_DATE,
  expected_date DATE NOT NULL,
  status VARCHAR(32) NOT NULL DEFAULT 'Draft' CHECK (status IN ('Draft', 'Pending Approval', 'Approved', 'Posted', 'Paid', 'Cancelled')),
  total_amount NUMERIC(16, 2) NOT NULL DEFAULT 0 CHECK (total_amount >= 0),
  requested_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (organization_id, po_number)
);

CREATE TABLE IF NOT EXISTS purchase_order_lines (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  purchase_order_id UUID NOT NULL REFERENCES purchase_orders(id) ON DELETE CASCADE,
  item_id UUID REFERENCES items(id) ON DELETE SET NULL,
  sku VARCHAR(48) NOT NULL,
  description TEXT NOT NULL,
  qty INTEGER NOT NULL CHECK (qty > 0),
  unit_price NUMERIC(14, 2) NOT NULL CHECK (unit_price > 0)
);

CREATE TABLE IF NOT EXISTS goods_receipts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  purchase_order_id UUID NOT NULL REFERENCES purchase_orders(id),
  warehouse_id UUID NOT NULL REFERENCES warehouses(id),
  grn_number VARCHAR(48) NOT NULL,
  received_date DATE NOT NULL DEFAULT CURRENT_DATE,
  received_by UUID REFERENCES users(id) ON DELETE SET NULL,
  qc_status VARCHAR(32) NOT NULL DEFAULT 'Pending QC' CHECK (qc_status IN ('Pending QC', 'Passed', 'Partial Variance')),
  status VARCHAR(32) NOT NULL DEFAULT 'Draft' CHECK (status IN ('Draft', 'Pending Approval', 'Posted')),
  UNIQUE (organization_id, grn_number)
);

CREATE TABLE IF NOT EXISTS stock_ledger_movements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  warehouse_id UUID NOT NULL REFERENCES warehouses(id),
  item_id UUID REFERENCES items(id) ON DELETE SET NULL,
  sku VARCHAR(48) NOT NULL,
  movement_type VARCHAR(24) NOT NULL CHECK (movement_type IN ('Receipt', 'Issue', 'Adjustment', 'Transfer')),
  qty_delta INTEGER NOT NULL CHECK (qty_delta <> 0),
  unit_cost NUMERIC(14, 2) NOT NULL CHECK (unit_cost >= 0),
  valuation_impact NUMERIC(16, 2) NOT NULL,
  reference_doc VARCHAR(64) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS sales_orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  order_number VARCHAR(48) NOT NULL,
  customer_name VARCHAR(160) NOT NULL,
  order_date DATE NOT NULL DEFAULT CURRENT_DATE,
  fulfillment_status VARCHAR(32) NOT NULL DEFAULT 'Allocated',
  status VARCHAR(32) NOT NULL DEFAULT 'Approved',
  total_amount NUMERIC(16, 2) NOT NULL CHECK (total_amount >= 0),
  owner_id UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (organization_id, order_number)
);

CREATE TABLE IF NOT EXISTS sales_order_lines (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sales_order_id UUID NOT NULL REFERENCES sales_orders(id) ON DELETE CASCADE,
  item_id UUID REFERENCES items(id) ON DELETE SET NULL,
  sku VARCHAR(48) NOT NULL,
  qty INTEGER NOT NULL CHECK (qty > 0),
  unit_price NUMERIC(14, 2) NOT NULL CHECK (unit_price >= 0)
);

CREATE TABLE IF NOT EXISTS invoices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  sales_order_id UUID REFERENCES sales_orders(id) ON DELETE SET NULL,
  invoice_number VARCHAR(48) NOT NULL,
  idempotency_key VARCHAR(128) NOT NULL,
  customer_name VARCHAR(160) NOT NULL,
  due_date DATE NOT NULL,
  total_amount NUMERIC(16, 2) NOT NULL CHECK (total_amount >= 0),
  paid_amount NUMERIC(16, 2) NOT NULL DEFAULT 0 CHECK (paid_amount >= 0 AND paid_amount <= total_amount),
  match_status VARCHAR(32) NOT NULL DEFAULT 'Pending Receipt',
  status VARCHAR(32) NOT NULL DEFAULT 'Posted',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (organization_id, invoice_number),
  UNIQUE (organization_id, idempotency_key)
);

CREATE TABLE IF NOT EXISTS payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  invoice_id UUID NOT NULL REFERENCES invoices(id),
  payment_ref VARCHAR(48) NOT NULL,
  payment_date DATE NOT NULL DEFAULT CURRENT_DATE,
  method VARCHAR(32) NOT NULL,
  amount NUMERIC(16, 2) NOT NULL CHECK (amount > 0),
  status VARCHAR(24) NOT NULL DEFAULT 'Paid',
  UNIQUE (organization_id, payment_ref)
);

CREATE TABLE IF NOT EXISTS approvals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  entity_type VARCHAR(48) NOT NULL,
  entity_ref VARCHAR(64) NOT NULL,
  requester_id UUID REFERENCES users(id) ON DELETE SET NULL,
  approver_id UUID REFERENCES users(id) ON DELETE SET NULL,
  amount NUMERIC(16, 2) NOT NULL DEFAULT 0 CHECK (amount >= 0),
  approval_limit_snapshot NUMERIC(16, 2),
  status VARCHAR(32) NOT NULL DEFAULT 'Pending Approval' CHECK (status IN ('Pending Approval', 'Approved', 'Cancelled')),
  decided_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_stock_movements_wh_sku
  ON stock_ledger_movements (warehouse_id, sku, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_po_org_status
  ON purchase_orders (organization_id, status);
CREATE INDEX IF NOT EXISTS idx_invoices_org_status
  ON invoices (organization_id, status);
CREATE INDEX IF NOT EXISTS idx_approvals_org_status
  ON approvals (organization_id, status);
