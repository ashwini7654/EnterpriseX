export type ErpRole =
  | "Procurement Officer"
  | "Warehouse Operator"
  | "Sales User"
  | "Finance Officer"
  | "Department Manager"
  | "ERP Administrator"
  | "Viewer";

export type ApiSignupRole =
  | "admin"
  | "finance"
  | "procurement"
  | "sales"
  | "warehouse"
  | "viewer";

export function mapApiRoleToErpRole(apiRole: string): ErpRole {
  switch (apiRole) {
    case "admin":
    case "erp_admin":
      return "ERP Administrator";
    case "finance":
    case "finance_officer":
      return "Finance Officer";
    case "procurement":
    case "procurement_officer":
      return "Procurement Officer";
    case "sales":
    case "sales_user":
      return "Sales User";
    case "warehouse":
    case "warehouse_operator":
      return "Warehouse Operator";
    case "department_manager":
      return "Department Manager";
    default:
      return "Viewer";
  }
}

export type ErpModule =
  | "dashboard"
  | "procurement"
  | "inventory"
  | "sales"
  | "finance"
  | "approvals"
  | "reports"
  | "audit-trail"
  | "settings";

export type ErpAction =
  | "create_vendor"
  | "create_po"
  | "receive_goods"
  | "adjust_stock"
  | "create_sales_order"
  | "record_payment"
  | "post_journal"
  | "lock_period"
  | "approve_request"
  | "manage_settings";

export interface RoleDefinition {
  role: ErpRole;
  shortLabel: string;
  description: string;
  approvalLimit: number | null; // null = unlimited, 0 = cannot approve
  allowedModules: ErpModule[];
  allowedActions: ErpAction[];
  userName: string;
  userEmail: string;
  avatarInitials: string;
}

export const ROLE_DEFINITIONS: Record<ErpRole, RoleDefinition> = {
  "ERP Administrator": {
    role: "ERP Administrator",
    shortLabel: "Admin",
    description: "Full system access, configuration, and unlimited approval authority.",
    approvalLimit: null,
    allowedModules: [
      "dashboard",
      "procurement",
      "inventory",
      "sales",
      "finance",
      "approvals",
      "reports",
      "audit-trail",
      "settings",
    ],
    allowedActions: [
      "create_vendor",
      "create_po",
      "receive_goods",
      "adjust_stock",
      "create_sales_order",
      "record_payment",
      "post_journal",
      "lock_period",
      "approve_request",
      "manage_settings",
    ],
    userName: "Elena Vance",
    userEmail: "elena.vance@enterprisex.io",
    avatarInitials: "EV",
  },
  "Procurement Officer": {
    role: "Procurement Officer",
    shortLabel: "Procurement",
    description: "Manage vendors, draft purchase orders, and track inbound receipts.",
    approvalLimit: 0,
    allowedModules: ["dashboard", "procurement", "inventory", "reports"],
    allowedActions: ["create_vendor", "create_po", "receive_goods"],
    userName: "Marcus Thorne",
    userEmail: "marcus.thorne@enterprisex.io",
    avatarInitials: "MT",
  },
  "Warehouse Operator": {
    role: "Warehouse Operator",
    shortLabel: "Warehouse",
    description: "Receive goods, manage bin utilization, and post stock adjustments.",
    approvalLimit: 0,
    allowedModules: ["dashboard", "inventory", "procurement"],
    allowedActions: ["receive_goods", "adjust_stock"],
    userName: "Priya Nair",
    userEmail: "priya.nair@enterprisex.io",
    avatarInitials: "PN",
  },
  "Sales User": {
    role: "Sales User",
    shortLabel: "Sales",
    description: "Create sales orders, manage customer invoices, and track collections.",
    approvalLimit: 0,
    allowedModules: ["dashboard", "sales", "inventory", "reports"],
    allowedActions: ["create_sales_order", "record_payment"],
    userName: "Julian Mercer",
    userEmail: "julian.mercer@enterprisex.io",
    avatarInitials: "JM",
  },
  "Finance Officer": {
    role: "Finance Officer",
    shortLabel: "Finance",
    description: "Post journal entries, reconcile invoices, manage periods, and approve up to $50k.",
    approvalLimit: 50000,
    allowedModules: [
      "dashboard",
      "finance",
      "sales",
      "procurement",
      "approvals",
      "reports",
      "audit-trail",
    ],
    allowedActions: ["record_payment", "post_journal", "lock_period", "approve_request"],
    userName: "Claire Sterling",
    userEmail: "claire.sterling@enterprisex.io",
    avatarInitials: "CS",
  },
  "Department Manager": {
    role: "Department Manager",
    shortLabel: "Manager",
    description: "Review operational reports and approve requests up to $25,000.",
    approvalLimit: 25000,
    allowedModules: [
      "dashboard",
      "procurement",
      "inventory",
      "sales",
      "approvals",
      "reports",
    ],
    allowedActions: ["create_po", "approve_request"],
    userName: "David Kim",
    userEmail: "david.kim@enterprisex.io",
    avatarInitials: "DK",
  },
  Viewer: {
    role: "Viewer",
    shortLabel: "Viewer",
    description: "Read-only access to executive overview and operational reports.",
    approvalLimit: 0,
    allowedModules: ["dashboard", "reports"],
    allowedActions: [],
    userName: "Guest Viewer",
    userEmail: "viewer@enterprisex.io",
    avatarInitials: "GV",
  },
};

export const ALL_ROLES: ErpRole[] = Object.keys(ROLE_DEFINITIONS) as ErpRole[];

export function canAccessModule(role: ErpRole, mod: ErpModule): boolean {
  return ROLE_DEFINITIONS[role].allowedModules.includes(mod);
}

export function canPerformAction(role: ErpRole, action: ErpAction): boolean {
  return ROLE_DEFINITIONS[role].allowedActions.includes(action);
}

export function getModuleFromPath(pathname: string): ErpModule {
  if (pathname.startsWith("/procurement")) return "procurement";
  if (pathname.startsWith("/inventory")) return "inventory";
  if (pathname.startsWith("/sales")) return "sales";
  if (pathname.startsWith("/finance")) return "finance";
  if (pathname.startsWith("/approvals")) return "approvals";
  if (pathname.startsWith("/reports")) return "reports";
  if (pathname.startsWith("/audit-trail")) return "audit-trail";
  if (pathname.startsWith("/settings")) return "settings";
  return "dashboard";
}
