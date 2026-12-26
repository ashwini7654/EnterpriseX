import { dbManager, DEFAULT_ORG_ID } from "../../db/client";
import { AppError } from "../../middleware/errorHandler";

export interface Vendor {
  id: string;
  code: string;
  name: string;
  category: string;
  email: string;
  paymentTerms: "Net 15" | "Net 30" | "Net 45" | "Net 60";
  status: "Approved" | "Pending Approval" | "Draft";
  spendYtd: number;
  rating: number;
  country: string;
}

export interface PurchaseOrderLine {
  sku: string;
  description: string;
  qty: number;
  unitPrice: number;
}

export interface PurchaseOrder {
  id: string;
  poNumber: string;
  vendorId: string;
  vendorName: string;
  warehouse: string;
  orderDate: string;
  expectedDate: string;
  status: "Draft" | "Pending Approval" | "Approved" | "Posted" | "Paid" | "Cancelled";
  lines: PurchaseOrderLine[];
  totalAmount: number;
  requestedBy: string;
}

export interface GoodsReceipt {
  id: string;
  grnNumber: string;
  poNumber: string;
  vendorName: string;
  warehouse: string;
  receivedDate: string;
  receivedBy: string;
  itemsCount: number;
  status: "Posted" | "Pending Approval" | "Draft";
  qcStatus: "Passed" | "Partial Variance" | "Pending QC";
}

function isUuid(val: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(val);
}

class ProcurementRepository {
  private vendors: Vendor[] = [
    {
      id: "v-1",
      code: "VND-1001",
      name: "Apex Precision Components",
      category: "Hardware & Assemblies",
      email: "billing@apexprecision.com",
      paymentTerms: "Net 30",
      status: "Approved",
      spendYtd: 482500,
      rating: 4.8,
      country: "United States",
    },
    {
      id: "v-2",
      code: "VND-1002",
      name: "Nordic Cloud Infrastructure",
      category: "IT & Cloud Services",
      email: "ar@nordiccloud.io",
      paymentTerms: "Net 45",
      status: "Approved",
      spendYtd: 319000,
      rating: 4.9,
      country: "Sweden",
    },
    {
      id: "v-3",
      code: "VND-1003",
      name: "Vanguard Logistics Group",
      category: "Freight & Fulfillment",
      email: "accounts@vanguardlogistics.com",
      paymentTerms: "Net 30",
      status: "Approved",
      spendYtd: 214800,
      rating: 4.5,
      country: "Germany",
    },
    {
      id: "v-4",
      code: "VND-1004",
      name: "Meridian Packaging Systems",
      category: "Packaging & Supplies",
      email: "orders@meridianpack.com",
      paymentTerms: "Net 15",
      status: "Pending Approval",
      spendYtd: 64200,
      rating: 4.3,
      country: "Canada",
    },
  ];

  private purchaseOrders: PurchaseOrder[] = [
    {
      id: "po-1",
      poNumber: "PO-2026-0841",
      vendorId: "v-1",
      vendorName: "Apex Precision Components",
      warehouse: "WH-NYC-01",
      orderDate: "2026-12-18",
      expectedDate: "2026-12-29",
      status: "Pending Approval",
      requestedBy: "Marcus Thorne",
      lines: [
        { sku: "SKU-1042", description: "CNC Machined Aluminum Chassis", qty: 120, unitPrice: 145 },
        { sku: "SKU-1088", description: "High-Torque Servo Actuator", qty: 40, unitPrice: 310 },
      ],
      totalAmount: 29800,
    },
    {
      id: "po-2",
      poNumber: "PO-2026-0840",
      vendorId: "v-2",
      vendorName: "Nordic Cloud Infrastructure",
      warehouse: "WH-NYC-01",
      orderDate: "2026-12-12",
      expectedDate: "2026-12-20",
      status: "Posted",
      requestedBy: "Elena Vance",
      lines: [
        { sku: "SKU-9010", description: "Dedicated Compute Cluster Q1", qty: 1, unitPrice: 18400 },
      ],
      totalAmount: 18400,
    },
  ];

  private goodsReceipts: GoodsReceipt[] = [
    {
      id: "grn-1",
      grnNumber: "GRN-2026-0412",
      poNumber: "PO-2026-0840",
      vendorName: "Nordic Cloud Infrastructure",
      warehouse: "WH-NYC-01",
      receivedDate: "2026-12-20",
      receivedBy: "Priya Nair",
      itemsCount: 1,
      status: "Posted",
      qcStatus: "Passed",
    },
  ];

  async listVendors(organizationId = DEFAULT_ORG_ID): Promise<Vendor[]> {
    if (!dbManager.isConfigured()) {
      return [...this.vendors];
    }
    const pool = dbManager.getPool();
    const { rows } = await pool.query<{
      id: string;
      code: string;
      name: string;
      category: string;
      email: string;
      payment_terms: Vendor["paymentTerms"];
      status: Vendor["status"];
      country: string;
      spend_ytd: string;
    }>(
      `SELECT v.id::text, v.code, v.name, v.category, v.email, v.payment_terms, v.status, v.country,
              COALESCE(SUM(po.total_amount), 0)::text AS spend_ytd
       FROM vendors v
       LEFT JOIN purchase_orders po ON po.vendor_id = v.id AND po.status <> 'Cancelled'
       WHERE v.organization_id = $1
       GROUP BY v.id
       ORDER BY v.created_at DESC`,
      [organizationId]
    );
    return rows.map((r) => ({
      id: r.id,
      code: r.code,
      name: r.name,
      category: r.category,
      email: r.email,
      paymentTerms: r.payment_terms,
      status: r.status,
      spendYtd: Number(r.spend_ytd),
      rating: 4.5,
      country: r.country,
    }));
  }

  async findVendorById(id: string, organizationId = DEFAULT_ORG_ID): Promise<Vendor | undefined> {
    if (!dbManager.isConfigured()) {
      return this.vendors.find((v) => v.id === id || v.code === id);
    }
    const pool = dbManager.getPool();
    const { rows } = await pool.query<{
      id: string;
      code: string;
      name: string;
      category: string;
      email: string;
      payment_terms: Vendor["paymentTerms"];
      status: Vendor["status"];
      country: string;
    }>(
      `SELECT id::text, code, name, category, email, payment_terms, status, country
       FROM vendors
       WHERE organization_id = $1 AND (id::text = $2 OR code = $2)
       LIMIT 1`,
      [organizationId, id]
    );
    if (!rows[0]) return undefined;
    const r = rows[0];
    return {
      id: r.id,
      code: r.code,
      name: r.name,
      category: r.category,
      email: r.email,
      paymentTerms: r.payment_terms,
      status: r.status,
      spendYtd: 0,
      rating: 4.5,
      country: r.country,
    };
  }

  async createVendor(vendor: Vendor, organizationId = DEFAULT_ORG_ID): Promise<Vendor> {
    if (!dbManager.isConfigured()) {
      this.vendors.unshift(vendor);
      return vendor;
    }
    const pool = dbManager.getPool();
    const { rows } = await pool.query<{ id: string }>(
      `INSERT INTO vendors (organization_id, code, name, category, email, payment_terms, status, country)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING id::text`,
      [
        organizationId,
        vendor.code,
        vendor.name,
        vendor.category,
        vendor.email,
        vendor.paymentTerms,
        vendor.status,
        vendor.country,
      ]
    );
    return { ...vendor, id: rows[0].id };
  }

  async listPurchaseOrders(organizationId = DEFAULT_ORG_ID): Promise<PurchaseOrder[]> {
    if (!dbManager.isConfigured()) {
      return [...this.purchaseOrders];
    }
    const pool = dbManager.getPool();
    const { rows: poRows } = await pool.query<{
      id: string;
      po_number: string;
      vendor_id: string;
      vendor_name: string;
      warehouse_code: string;
      order_date: Date;
      expected_date: Date;
      status: PurchaseOrder["status"];
      total_amount: string;
      requested_by_name: string | null;
    }>(
      `SELECT po.id::text, po.po_number, po.vendor_id::text, v.name AS vendor_name,
              w.code AS warehouse_code, po.order_date, po.expected_date, po.status,
              po.total_amount::text, u.full_name AS requested_by_name
       FROM purchase_orders po
       JOIN vendors v ON v.id = po.vendor_id
       JOIN warehouses w ON w.id = po.warehouse_id
       LEFT JOIN users u ON u.id = po.requested_by
       WHERE po.organization_id = $1
       ORDER BY po.created_at DESC`,
      [organizationId]
    );

    if (poRows.length === 0) return [];

    const poIds = poRows.map((p) => p.id);
    const { rows: lineRows } = await pool.query<{
      purchase_order_id: string;
      sku: string;
      description: string;
      qty: number;
      unit_price: string;
    }>(
      `SELECT purchase_order_id::text, sku, description, qty, unit_price::text
       FROM purchase_order_lines
       WHERE purchase_order_id = ANY($1::uuid[])`,
      [poIds]
    );

    const linesByPo = new Map<string, PurchaseOrderLine[]>();
    for (const l of lineRows) {
      const list = linesByPo.get(l.purchase_order_id) ?? [];
      list.push({
        sku: l.sku,
        description: l.description,
        qty: l.qty,
        unitPrice: Number(l.unit_price),
      });
      linesByPo.set(l.purchase_order_id, list);
    }

    return poRows.map((p) => ({
      id: p.id,
      poNumber: p.po_number,
      vendorId: p.vendor_id,
      vendorName: p.vendor_name,
      warehouse: p.warehouse_code,
      orderDate: new Date(p.order_date).toISOString().slice(0, 10),
      expectedDate: new Date(p.expected_date).toISOString().slice(0, 10),
      status: p.status,
      lines: linesByPo.get(p.id) ?? [],
      totalAmount: Number(p.total_amount),
      requestedBy: p.requested_by_name ?? "System",
    }));
  }

  async findPoById(id: string, organizationId = DEFAULT_ORG_ID): Promise<PurchaseOrder | undefined> {
    if (!dbManager.isConfigured()) {
      return this.purchaseOrders.find((po) => po.id === id || po.poNumber === id);
    }
    const all = await this.listPurchaseOrders(organizationId);
    return all.find((po) => po.id === id || po.poNumber === id);
  }

  async createPurchaseOrder(po: PurchaseOrder, organizationId = DEFAULT_ORG_ID): Promise<PurchaseOrder> {
    if (!dbManager.isConfigured()) {
      this.purchaseOrders.unshift(po);
      return po;
    }

    return dbManager.withTransaction(async (tx) => {
      const whRes = await tx.query<{ id: string }>(
        `SELECT id::text FROM warehouses
         WHERE organization_id = $1 AND (code = $2 OR id::text = $2)
         LIMIT 1`,
        [organizationId, po.warehouse]
      );
      if (!whRes.rows[0]) {
        throw new AppError(404, "WAREHOUSE_NOT_FOUND", `Warehouse ${po.warehouse} not found`);
      }

      const reqByUuid = isUuid(po.requestedBy) ? po.requestedBy : null;
      const poRes = await tx.query<{ id: string }>(
        `INSERT INTO purchase_orders
           (organization_id, vendor_id, warehouse_id, po_number, order_date, expected_date, status, total_amount, requested_by)
         VALUES ($1, $2::uuid, $3::uuid, $4, $5::date, $6::date, $7, $8, $9::uuid)
         RETURNING id::text`,
        [
          organizationId,
          po.vendorId,
          whRes.rows[0].id,
          po.poNumber,
          po.orderDate,
          po.expectedDate,
          po.status,
          po.totalAmount,
          reqByUuid,
        ]
      );

      const newPoId = poRes.rows[0].id;
      for (const line of po.lines) {
        await tx.query(
          `INSERT INTO purchase_order_lines (purchase_order_id, sku, description, qty, unit_price)
           VALUES ($1::uuid, $2, $3, $4, $5)`,
          [newPoId, line.sku, line.description, line.qty, line.unitPrice]
        );
      }

      return { ...po, id: newPoId };
    });
  }

  async updatePoStatus(
    poNumber: string,
    status: PurchaseOrder["status"],
    organizationId = DEFAULT_ORG_ID
  ): Promise<PurchaseOrder | undefined> {
    if (!dbManager.isConfigured()) {
      const found = this.purchaseOrders.find((p) => p.poNumber === poNumber);
      if (found) found.status = status;
      return found;
    }

    const pool = dbManager.getPool();
    await pool.query(
      `UPDATE purchase_orders
       SET status = $1
       WHERE organization_id = $2 AND (po_number = $3 OR id::text = $3)`,
      [status, organizationId, poNumber]
    );
    return this.findPoById(poNumber, organizationId);
  }

  async listGoodsReceipts(organizationId = DEFAULT_ORG_ID): Promise<GoodsReceipt[]> {
    if (!dbManager.isConfigured()) {
      return [...this.goodsReceipts];
    }
    const pool = dbManager.getPool();
    const { rows } = await pool.query<{
      id: string;
      grn_number: string;
      po_number: string;
      vendor_name: string;
      warehouse_code: string;
      received_date: Date;
      received_by_name: string | null;
      qc_status: GoodsReceipt["qcStatus"];
      status: GoodsReceipt["status"];
      items_count: string;
    }>(
      `SELECT gr.id::text, gr.grn_number, po.po_number, v.name AS vendor_name,
              w.code AS warehouse_code, gr.received_date, u.full_name AS received_by_name,
              gr.qc_status, gr.status,
              (SELECT COUNT(*)::text FROM purchase_order_lines pol WHERE pol.purchase_order_id = po.id) AS items_count
       FROM goods_receipts gr
       JOIN purchase_orders po ON po.id = gr.purchase_order_id
       JOIN vendors v ON v.id = po.vendor_id
       JOIN warehouses w ON w.id = gr.warehouse_id
       LEFT JOIN users u ON u.id = gr.received_by
       WHERE gr.organization_id = $1
       ORDER BY gr.received_date DESC`,
      [organizationId]
    );

    return rows.map((r) => ({
      id: r.id,
      grnNumber: r.grn_number,
      poNumber: r.po_number,
      vendorName: r.vendor_name,
      warehouse: r.warehouse_code,
      receivedDate: new Date(r.received_date).toISOString().slice(0, 10),
      receivedBy: r.received_by_name ?? "Warehouse Operator",
      itemsCount: Number(r.items_count),
      status: r.status,
      qcStatus: r.qc_status,
    }));
  }
}

export const procurementRepository = new ProcurementRepository();
