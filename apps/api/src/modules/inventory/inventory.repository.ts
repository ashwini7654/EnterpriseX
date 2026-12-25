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

  listWarehouses(): Warehouse[] {
    return [...this.warehouses];
  }

  listMovements(): StockMovement[] {
    return [...this.movements];
  }

  addMovement(m: StockMovement): StockMovement {
    this.movements.unshift(m);
    return m;
  }
}

export const inventoryRepository = new InventoryRepository();
