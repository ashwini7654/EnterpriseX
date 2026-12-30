export type ErpStatus =
  | "Draft"
  | "Pending Approval"
  | "Approved"
  | "Posted"
  | "Paid"
  | "Cancelled";

export interface OrgContextOption {
  id: string;
  org: string;
  branch: string;
  warehouse: string;
  currency: string;
}

export const ORG_CONTEXTS: OrgContextOption[] = [
  {
    id: "hq-nyc",
    org: "EnterpriseX Global",
    branch: "NA-East (New York)",
    warehouse: "WH-NYC-01",
    currency: "USD",
  },
  {
    id: "emea-fra",
    org: "EnterpriseX EMEA",
    branch: "DE-Central (Frankfurt)",
    warehouse: "WH-FRA-02",
    currency: "EUR",
  },
  {
    id: "apac-sg",
    org: "EnterpriseX APAC",
    branch: "SG-Hub (Singapore)",
    warehouse: "WH-SIN-03",
    currency: "USD",
  },
];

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

export const INITIAL_VENDORS: Vendor[] = [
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
  {
    id: "v-5",
    code: "VND-1005",
    name: "Kestrel Industrial Robotics",
    category: "Automation Equipment",
    email: "finance@kestrelrobotics.com",
    paymentTerms: "Net 60",
    status: "Approved",
    spendYtd: 695000,
    rating: 4.7,
    country: "Japan",
  },
  {
    id: "v-6",
    code: "VND-1006",
    name: "Solstice Raw Materials",
    category: "Metals & Polymers",
    email: "invoicing@solsticerm.com",
    paymentTerms: "Net 30",
    status: "Draft",
    spendYtd: 0,
    rating: 4.1,
    country: "United Kingdom",
  },
];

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
  status: ErpStatus;
  lines: PurchaseOrderLine[];
  totalAmount: number;
  requestedBy: string;
}

export const INITIAL_PURCHASE_ORDERS: PurchaseOrder[] = [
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
    vendorId: "v-5",
    vendorName: "Kestrel Industrial Robotics",
    warehouse: "WH-FRA-02",
    orderDate: "2026-12-15",
    expectedDate: "2026-12-27",
    status: "Approved",
    requestedBy: "Marcus Thorne",
    lines: [
      { sku: "SKU-2201", description: "6-Axis Pick & Place Arm", qty: 2, unitPrice: 24500 },
    ],
    totalAmount: 49000,
  },
  {
    id: "po-3",
    poNumber: "PO-2026-0839",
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
  {
    id: "po-4",
    poNumber: "PO-2026-0838",
    vendorId: "v-3",
    vendorName: "Vanguard Logistics Group",
    warehouse: "WH-SIN-03",
    orderDate: "2026-12-10",
    expectedDate: "2026-12-22",
    status: "Paid",
    requestedBy: "Marcus Thorne",
    lines: [
      { sku: "SKU-4012", description: "Cold-Chain Freight Container", qty: 6, unitPrice: 1950 },
    ],
    totalAmount: 11700,
  },
  {
    id: "po-5",
    poNumber: "PO-2026-0837",
    vendorId: "v-4",
    vendorName: "Meridian Packaging Systems",
    warehouse: "WH-NYC-01",
    orderDate: "2026-12-08",
    expectedDate: "2026-12-19",
    status: "Draft",
    requestedBy: "Marcus Thorne",
    lines: [
      { sku: "SKU-3055", description: "Anti-Static ESD Foam Inserts", qty: 500, unitPrice: 14.5 },
    ],
    totalAmount: 7250,
  },
  {
    id: "po-6",
    poNumber: "PO-2026-0836",
    vendorId: "v-1",
    vendorName: "Apex Precision Components",
    warehouse: "WH-FRA-02",
    orderDate: "2026-12-04",
    expectedDate: "2026-12-14",
    status: "Cancelled",
    requestedBy: "David Kim",
    lines: [
      { sku: "SKU-1042", description: "CNC Machined Aluminum Chassis", qty: 30, unitPrice: 145 },
    ],
    totalAmount: 4350,
  },
];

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

export const INITIAL_GOODS_RECEIPTS: GoodsReceipt[] = [
  {
    id: "grn-1",
    grnNumber: "GRN-2026-0412",
    poNumber: "PO-2026-0839",
    vendorName: "Nordic Cloud Infrastructure",
    warehouse: "WH-NYC-01",
    receivedDate: "2026-12-20",
    receivedBy: "Priya Nair",
    itemsCount: 1,
    status: "Posted",
    qcStatus: "Passed",
  },
  {
    id: "grn-2",
    grnNumber: "GRN-2026-0411",
    poNumber: "PO-2026-0840",
    vendorName: "Kestrel Industrial Robotics",
    warehouse: "WH-FRA-02",
    receivedDate: "2026-12-22",
    receivedBy: "Priya Nair",
    itemsCount: 2,
    status: "Pending Approval",
    qcStatus: "Pending QC",
  },
  {
    id: "grn-3",
    grnNumber: "GRN-2026-0410",
    poNumber: "PO-2026-0838",
    vendorName: "Vanguard Logistics Group",
    warehouse: "WH-SIN-03",
    receivedDate: "2026-12-19",
    receivedBy: "Priya Nair",
    itemsCount: 6,
    status: "Posted",
    qcStatus: "Passed",
  },
];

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

export const INITIAL_WAREHOUSES: Warehouse[] = [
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

export const INITIAL_STOCK_MOVEMENTS: StockMovement[] = [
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
  {
    id: "sm-3",
    date: "2026-12-21",
    sku: "SKU-1088",
    itemName: "High-Torque Servo Actuator",
    warehouse: "WH-NYC-01",
    type: "Issue",
    qtyDelta: -18,
    unitCost: 310,
    valuationImpact: -5580,
    reference: "SO-2026-1190",
  },
  {
    id: "sm-4",
    date: "2026-12-20",
    sku: "SKU-4012",
    itemName: "Cold-Chain Freight Container",
    warehouse: "WH-SIN-03",
    type: "Receipt",
    qtyDelta: 6,
    unitCost: 1950,
    valuationImpact: 11700,
    reference: "GRN-2026-0410",
  },
  {
    id: "sm-5",
    date: "2026-12-18",
    sku: "SKU-3055",
    itemName: "Anti-Static ESD Foam Inserts",
    warehouse: "WH-NYC-01",
    type: "Transfer",
    qtyDelta: -150,
    unitCost: 14.5,
    valuationImpact: -2175,
    reference: "TRF-2026-034",
  },
];

export interface SalesOrder {
  id: string;
  orderNumber: string;
  customer: string;
  orderDate: string;
  fulfillmentStatus: "Delivered" | "In Transit" | "Allocated" | "Draft";
  status: ErpStatus;
  totalAmount: number;
  owner: string;
}

export const INITIAL_SALES_ORDERS: SalesOrder[] = [
  {
    id: "so-1",
    orderNumber: "SO-2026-1192",
    customer: "Helios Aerospace Corp",
    orderDate: "2026-12-22",
    fulfillmentStatus: "Allocated",
    status: "Approved",
    totalAmount: 84500,
    owner: "Julian Mercer",
  },
  {
    id: "so-2",
    orderNumber: "SO-2026-1191",
    customer: "BioMed Dynamics",
    orderDate: "2026-12-20",
    fulfillmentStatus: "In Transit",
    status: "Posted",
    totalAmount: 42150,
    owner: "Julian Mercer",
  },
  {
    id: "so-3",
    orderNumber: "SO-2026-1190",
    customer: "Vertex Energy Solutions",
    orderDate: "2026-12-17",
    fulfillmentStatus: "Delivered",
    status: "Paid",
    totalAmount: 63900,
    owner: "Julian Mercer",
  },
  {
    id: "so-4",
    orderNumber: "SO-2026-1189",
    customer: "Orbital Manufacturing",
    orderDate: "2026-12-14",
    fulfillmentStatus: "Draft",
    status: "Draft",
    totalAmount: 19800,
    owner: "Julian Mercer",
  },
];

export interface SalesInvoice {
  id: string;
  invoiceNumber: string;
  orderNumber: string;
  customer: string;
  dueDate: string;
  amount: number;
  paidAmount: number;
  matchStatus: "3-Way Matched" | "Pending Receipt" | "Variance";
  status: ErpStatus;
}

export const INITIAL_INVOICES: SalesInvoice[] = [
  {
    id: "inv-1",
    invoiceNumber: "INV-2026-5082",
    orderNumber: "SO-2026-1191",
    customer: "BioMed Dynamics",
    dueDate: "2027-01-19",
    amount: 42150,
    paidAmount: 15000,
    matchStatus: "3-Way Matched",
    status: "Posted",
  },
  {
    id: "inv-2",
    invoiceNumber: "INV-2026-5081",
    orderNumber: "SO-2026-1190",
    customer: "Vertex Energy Solutions",
    dueDate: "2027-01-16",
    amount: 63900,
    paidAmount: 63900,
    matchStatus: "3-Way Matched",
    status: "Paid",
  },
  {
    id: "inv-3",
    invoiceNumber: "INV-2026-5080",
    orderNumber: "SO-2026-1192",
    customer: "Helios Aerospace Corp",
    dueDate: "2027-01-22",
    amount: 84500,
    paidAmount: 0,
    matchStatus: "Pending Receipt",
    status: "Approved",
  },
];

export interface PaymentRecord {
  id: string;
  paymentRef: string;
  invoiceNumber: string;
  customer: string;
  date: string;
  method: "ACH Wire" | "SEPA Transfer" | "Corporate Card";
  amount: number;
  status: "Posted" | "Paid";
}

export const INITIAL_PAYMENTS: PaymentRecord[] = [
  {
    id: "pay-1",
    paymentRef: "PAY-2026-9921",
    invoiceNumber: "INV-2026-5081",
    customer: "Vertex Energy Solutions",
    date: "2026-12-21",
    method: "ACH Wire",
    amount: 63900,
    status: "Paid",
  },
  {
    id: "pay-2",
    paymentRef: "PAY-2026-9920",
    invoiceNumber: "INV-2026-5082",
    customer: "BioMed Dynamics",
    date: "2026-12-23",
    method: "SEPA Transfer",
    amount: 15000,
    status: "Posted",
  },
];

export interface AccountNode {
  code: string;
  name: string;
  type: "Asset" | "Liability" | "Equity" | "Revenue" | "Expense";
  balance: number;
  parentCode?: string;
}

export const CHART_OF_ACCOUNTS: AccountNode[] = [
  { code: "1000", name: "Current Assets", type: "Asset", balance: 6295400 },
  { code: "1100", name: "Cash & Cash Equivalents", type: "Asset", balance: 2840000, parentCode: "1000" },
  { code: "1200", name: "Accounts Receivable", type: "Asset", balance: 1125000, parentCode: "1000" },
  { code: "1300", name: "Inventory Valuation", type: "Asset", balance: 4047400, parentCode: "1000" },
  { code: "2000", name: "Current Liabilities", type: "Liability", balance: 892400 },
  { code: "2100", name: "Accounts Payable", type: "Liability", balance: 642400, parentCode: "2000" },
  { code: "2200", name: "Accrued Expenses", type: "Liability", balance: 250000, parentCode: "2000" },
  { code: "3000", name: "Retained Earnings", type: "Equity", balance: 4120000 },
  { code: "4000", name: "Operating Revenue", type: "Revenue", balance: 3480000 },
  { code: "5000", name: "Cost of Goods Sold", type: "Expense", balance: 1890000 },
  { code: "6000", name: "Operating Expenses", type: "Expense", balance: 645000 },
];

export interface JournalEntryLine {
  accountCode: string;
  accountName: string;
  debit: number;
  credit: number;
}

export interface JournalEntry {
  id: string;
  entryNumber: string;
  date: string;
  memo: string;
  sourceModule: "Procurement" | "Sales" | "Inventory" | "Manual GL";
  status: "Posted" | "Draft";
  lines: JournalEntryLine[];
}

export const INITIAL_JOURNAL_ENTRIES: JournalEntry[] = [
  {
    id: "je-1",
    entryNumber: "JE-2026-3045",
    date: "2026-12-23",
    memo: "Customer partial wire settlement INV-2026-5082",
    sourceModule: "Sales",
    status: "Posted",
    lines: [
      { accountCode: "1100", accountName: "Cash & Cash Equivalents", debit: 15000, credit: 0 },
      { accountCode: "1200", accountName: "Accounts Receivable", debit: 0, credit: 15000 },
    ],
  },
  {
    id: "je-2",
    entryNumber: "JE-2026-3044",
    date: "2026-12-22",
    memo: "Inventory receipt GRN-2026-0411 (Kestrel Robotics)",
    sourceModule: "Procurement",
    status: "Posted",
    lines: [
      { accountCode: "1300", accountName: "Inventory Valuation", debit: 49000, credit: 0 },
      { accountCode: "2100", accountName: "Accounts Payable", debit: 0, credit: 49000 },
    ],
  },
  {
    id: "je-3",
    entryNumber: "JE-2026-3043",
    date: "2026-12-21",
    memo: "Year-end warehouse cycle count shrinkage ADJ-2026-091",
    sourceModule: "Inventory",
    status: "Draft",
    lines: [
      { accountCode: "5000", accountName: "Cost of Goods Sold", debit: 580, credit: 0 },
      { accountCode: "1300", accountName: "Inventory Valuation", debit: 0, credit: 580 },
    ],
  },
];

export interface FinancialPeriod {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
  status: "Open" | "Soft-Closed" | "Locked";
  closedBy?: string;
}

export const INITIAL_PERIODS: FinancialPeriod[] = [
  { id: "p-1", name: "FY2026 - Q1", startDate: "2026-01-01", endDate: "2026-03-31", status: "Locked", closedBy: "Claire Sterling" },
  { id: "p-2", name: "FY2026 - Q2", startDate: "2026-04-01", endDate: "2026-06-30", status: "Locked", closedBy: "Claire Sterling" },
  { id: "p-3", name: "FY2026 - Q3", startDate: "2026-07-01", endDate: "2026-09-30", status: "Soft-Closed", closedBy: "Claire Sterling" },
  { id: "p-4", name: "FY2026 - Q4", startDate: "2026-10-01", endDate: "2026-12-31", status: "Open" },
];

export interface ApprovalItem {
  id: string;
  reference: string;
  type: "Purchase Order" | "Vendor Onboarding" | "Journal Entry" | "Stock Adjustment";
  requester: string;
  department: string;
  amount: number;
  submittedDate: string;
  status: "Pending Approval" | "Approved" | "Cancelled";
  summary: string;
}

export const INITIAL_APPROVALS: ApprovalItem[] = [
  {
    id: "apr-1",
    reference: "PO-2026-0841",
    type: "Purchase Order",
    requester: "Marcus Thorne",
    department: "Hardware Manufacturing",
    amount: 29800,
    submittedDate: "2026-12-18",
    status: "Pending Approval",
    summary: "Apex Precision Components — 120x Aluminum Chassis + 40x Servo Actuators",
  },
  {
    id: "apr-2",
    reference: "PO-2026-0845",
    type: "Purchase Order",
    requester: "Marcus Thorne",
    department: "EMEA Operations",
    amount: 62500,
    submittedDate: "2026-12-23",
    status: "Pending Approval",
    summary: "Kestrel Industrial Robotics — Automated Palletizing Cell",
  },
  {
    id: "apr-3",
    reference: "VND-1004",
    type: "Vendor Onboarding",
    requester: "Marcus Thorne",
    department: "Supply Chain",
    amount: 0,
    submittedDate: "2026-12-20",
    status: "Pending Approval",
    summary: "Meridian Packaging Systems — Net 15 terms & compliance verification",
  },
  {
    id: "apr-4",
    reference: "JE-2026-3043",
    type: "Journal Entry",
    requester: "Priya Nair",
    department: "Warehouse Ops",
    amount: 580,
    submittedDate: "2026-12-23",
    status: "Pending Approval",
    summary: "Cycle count shrinkage adjustment for SKU-1042 (WH-NYC-01)",
  },
];

export interface AuditEvent {
  id: string;
  timestamp: string;
  actor: string;
  role: string;
  module: string;
  action: string;
  entityRef: string;
  details: string;
}

export const INITIAL_AUDIT_EVENTS: AuditEvent[] = [
  {
    id: "aud-1",
    timestamp: "2026-12-25 14:22:10 UTC",
    actor: "Claire Sterling",
    role: "Finance Officer",
    module: "Finance",
    action: "Posted Journal Entry",
    entityRef: "JE-2026-3045",
    details: "Balanced entry ($15,000.00) posted to Cash & AR",
  },
  {
    id: "aud-2",
    timestamp: "2026-12-24 17:05:44 UTC",
    actor: "Priya Nair",
    role: "Warehouse Operator",
    module: "Inventory",
    action: "Logged Stock Adjustment",
    entityRef: "ADJ-2026-091",
    details: "Adjusted SKU-1042 by -4 units in WH-NYC-01",
  },
  {
    id: "aud-3",
    timestamp: "2026-12-23 11:48:19 UTC",
    actor: "Marcus Thorne",
    role: "Procurement Officer",
    module: "Procurement",
    action: "Submitted PO for Approval",
    entityRef: "PO-2026-0841",
    details: "Total $29,800.00 routed to Department Manager / Finance",
  },
  {
    id: "aud-4",
    timestamp: "2026-12-22 09:15:02 UTC",
    actor: "Elena Vance",
    role: "ERP Administrator",
    module: "Governance",
    action: "Updated Approval Threshold",
    entityRef: "POLICY-APR-02",
    details: "Department Manager limit verified at $25,000.00",
  },
];

export const REVENUE_VS_SPEND_SERIES = [
  { month: "Jul", revenue: 480000, spend: 295000 },
  { month: "Aug", revenue: 525000, spend: 310000 },
  { month: "Sep", revenue: 510000, spend: 342000 },
  { month: "Oct", revenue: 590000, spend: 368000 },
  { month: "Nov", revenue: 645000, spend: 390000 },
  { month: "Dec", revenue: 730000, spend: 415000 },
];
