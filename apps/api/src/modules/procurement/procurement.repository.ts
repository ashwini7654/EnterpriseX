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

  listVendors(): Vendor[] {
    return [...this.vendors];
  }

  findVendorById(id: string): Vendor | undefined {
    return this.vendors.find((v) => v.id === id);
  }

  createVendor(vendor: Vendor): Vendor {
    this.vendors.unshift(vendor);
    return vendor;
  }

  listPurchaseOrders(): PurchaseOrder[] {
    return [...this.purchaseOrders];
  }

  findPoById(id: string): PurchaseOrder | undefined {
    return this.purchaseOrders.find((po) => po.id === id || po.poNumber === id);
  }

  createPurchaseOrder(po: PurchaseOrder): PurchaseOrder {
    this.purchaseOrders.unshift(po);
    return po;
  }

  updatePoStatus(
    poNumber: string,
    status: PurchaseOrder["status"]
  ): PurchaseOrder | undefined {
    const found = this.purchaseOrders.find((p) => p.poNumber === poNumber);
    if (found) found.status = status;
    return found;
  }

  listGoodsReceipts(): GoodsReceipt[] {
    return [...this.goodsReceipts];
  }
}

export const procurementRepository = new ProcurementRepository();
