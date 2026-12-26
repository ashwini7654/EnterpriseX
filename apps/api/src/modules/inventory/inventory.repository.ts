import { dbManager, DEFAULT_ORG_ID } from "../../db/client";
import { AppError } from "../../middleware/errorHandler";

export interface Warehouse {
  id: string;
  code: string;
  name: string;
  location: string;
  capacityPct: number;
  skuCount: number;
  totalValue: number;
  manager: string;
  status: "Operational" | "Near Capacity";
}

export interface StockMovement {
  id: string;
  date: string;
  sku: string;
  itemName: string;
  warehouse: string;
  type: "Receipt" | "Issue" | "Adjustment" | "Transfer";
  qtyDelta: number;
  unitCost: number;
  valuationImpact: number;
  reference: string;
}

class InventoryRepository {
  private warehouses: Warehouse[] = [
    {
      id: "wh-1",
      code: "WH-NYC-01",
      name: "North America East Hub",
      location: "Newark, NJ",
      capacityPct: 78,
      skuCount: 1420,
      totalValue: 1845000,
      manager: "Priya Nair",
      status: "Operational",
    },
    {
      id: "wh-2",
      code: "WH-FRA-02",
      name: "EMEA Central Fulfillment",
      location: "Frankfurt, DE",
      capacityPct: 91,
      skuCount: 980,
      totalValue: 1290400,
      manager: "Lukas Weber",
      status: "Near Capacity",
    },
    {
      id: "wh-3",
      code: "WH-SIN-03",
      name: "APAC Maritime Depot",
      location: "Jurong, SG",
      capacityPct: 64,
      skuCount: 745,
      totalValue: 912000,
      manager: "Wei Chen",
      status: "Operational",
    },
  ];

  private movements: StockMovement[] = [
    {
      id: "sm-1",
      date: "2026-12-23",
      sku: "SKU-1042",
      itemName: "CNC Machined Aluminum Chassis",
      warehouse: "WH-NYC-01",
      type: "Adjustment",
      qtyDelta: -4,
      unitCost: 145,
      valuationImpact: -580,
      reference: "ADJ-2026-091",
    },
    {
      id: "sm-2",
      date: "2026-12-22",
      sku: "SKU-2201",
      itemName: "6-Axis Pick & Place Arm",
      warehouse: "WH-FRA-02",
      type: "Receipt",
      qtyDelta: 2,
      unitCost: 24500,
      valuationImpact: 49000,
      reference: "GRN-2026-0411",
    },
  ];

  async listWarehouses(organizationId = DEFAULT_ORG_ID): Promise<Warehouse[]> {
    if (!dbManager.isConfigured()) {
      return [...this.warehouses];
    }
    const pool = dbManager.getPool();
    const { rows } = await pool.query<{
      id: string;
      code: string;
      name: string;
      location: string;
      capacity_pct: number;
      status: Warehouse["status"];
      sku_count: string;
      total_value: string;
    }>(
      `SELECT w.id::text, w.code, w.name, w.location, w.capacity_pct, w.status,
              COUNT(DISTINCT m.sku)::text AS sku_count,
              COALESCE(SUM(m.valuation_impact), 0)::text AS total_value
       FROM warehouses w
       LEFT JOIN stock_ledger_movements m ON m.warehouse_id = w.id
       WHERE w.organization_id = $1
       GROUP BY w.id
       ORDER BY w.code ASC`,
      [organizationId]
    );
    return rows.map((r) => ({
      id: r.id,
      code: r.code,
      name: r.name,
      location: r.location,
      capacityPct: r.capacity_pct,
      skuCount: Number(r.sku_count),
      totalValue: Number(r.total_value),
      manager: "Warehouse Manager",
      status: r.status,
    }));
  }

  async listMovements(organizationId = DEFAULT_ORG_ID): Promise<StockMovement[]> {
    if (!dbManager.isConfigured()) {
      return [...this.movements];
    }
    const pool = dbManager.getPool();
    const { rows } = await pool.query<{
      id: string;
      created_at: Date;
      sku: string;
      item_name: string | null;
      warehouse_code: string;
      movement_type: StockMovement["type"];
      qty_delta: number;
      unit_cost: string;
      valuation_impact: string;
      reference_doc: string;
    }>(
      `SELECT m.id::text, m.created_at, m.sku, i.name AS item_name,
              w.code AS warehouse_code, m.movement_type, m.qty_delta,
              m.unit_cost::text, m.valuation_impact::text, m.reference_doc
       FROM stock_ledger_movements m
       JOIN warehouses w ON w.id = m.warehouse_id
       LEFT JOIN items i ON i.id = m.item_id
       WHERE m.organization_id = $1
       ORDER BY m.created_at DESC`,
      [organizationId]
    );
    return rows.map((r) => ({
      id: r.id,
      date: new Date(r.created_at).toISOString().slice(0, 10),
      sku: r.sku,
      itemName: r.item_name ?? r.sku,
      warehouse: r.warehouse_code,
      type: r.movement_type,
      qtyDelta: r.qty_delta,
      unitCost: Number(r.unit_cost),
      valuationImpact: Number(r.valuation_impact),
      reference: r.reference_doc,
    }));
  }

  async addMovement(m: StockMovement, organizationId = DEFAULT_ORG_ID): Promise<StockMovement> {
    if (!dbManager.isConfigured()) {
      this.movements.unshift(m);
      return m;
    }

    return dbManager.withTransaction(async (tx) => {
      const whRes = await tx.query<{ id: string }>(
        `SELECT id::text FROM warehouses
         WHERE organization_id = $1 AND (code = $2 OR id::text = $2)
         FOR UPDATE`,
        [organizationId, m.warehouse]
      );
      if (!whRes.rows[0]) {
        throw new AppError(404, "WAREHOUSE_NOT_FOUND", `Warehouse ${m.warehouse} not found`);
      }

      const itemRes = await tx.query<{ id: string }>(
        `INSERT INTO items (organization_id, sku, name, unit_cost)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (organization_id, sku) DO UPDATE SET unit_cost = EXCLUDED.unit_cost
         RETURNING id::text`,
        [organizationId, m.sku, m.itemName || m.sku, m.unitCost]
      );

      const { rows } = await tx.query<{ id: string }>(
        `INSERT INTO stock_ledger_movements
           (organization_id, warehouse_id, item_id, sku, movement_type, qty_delta, unit_cost, valuation_impact, reference_doc)
         VALUES ($1, $2::uuid, $3::uuid, $4, $5, $6, $7, $8, $9)
         RETURNING id::text`,
        [
          organizationId,
          whRes.rows[0].id,
          itemRes.rows[0].id,
          m.sku,
          m.type,
          m.qtyDelta,
          m.unitCost,
          m.valuationImpact,
          m.reference,
        ]
      );

      return { ...m, id: rows[0].id };
    });
  }
}

export const inventoryRepository = new InventoryRepository();
