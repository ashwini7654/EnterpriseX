export type SignupRole =
  | "admin"
  | "finance"
  | "procurement"
  | "sales"
  | "warehouse"
  | "viewer";

export type ErpRoleKey =
  | "procurement_officer"
  | "warehouse_operator"
  | "sales_user"
  | "finance_officer"
  | "department_manager"
  | "erp_admin"
  | SignupRole;

export interface RolePolicy {
  key: ErpRoleKey;
  displayName: string;
  approvalLimit: number | null; // null = unlimited
  permissions: string[];
  aiAllowedSources: string[];
}

const ADMIN_POLICY: RolePolicy = {
  key: "erp_admin",
  displayName: "ERP Administrator",
  approvalLimit: null,
  permissions: [
    "procurement:read",
    "procurement:write",
    "inventory:read",
    "inventory:write",
    "sales:read",
    "sales:write",
    "invoicing:read",
    "invoicing:write",
    "finance:read",
    "finance:write",
    "approvals:read",
    "approvals:decide",
    "reporting:read",
    "ai:assist",
  ],
  aiAllowedSources: ["purchase_order", "vendor", "inventory", "invoice", "journal_entry", "policy"],
};

const PROCUREMENT_POLICY: RolePolicy = {
  key: "procurement_officer",
  displayName: "Procurement Officer",
  approvalLimit: 0,
  permissions: [
    "procurement:read",
    "procurement:write",
    "inventory:read",
    "reporting:read",
    "ai:assist",
  ],
  aiAllowedSources: ["purchase_order", "vendor", "inventory"],
};

const WAREHOUSE_POLICY: RolePolicy = {
  key: "warehouse_operator",
  displayName: "Warehouse Operator",
  approvalLimit: 0,
  permissions: [
    "inventory:read",
    "inventory:write",
    "procurement:read",
    "ai:assist",
  ],
  aiAllowedSources: ["inventory", "purchase_order"],
};

const SALES_POLICY: RolePolicy = {
  key: "sales_user",
  displayName: "Sales User",
  approvalLimit: 0,
  permissions: [
    "sales:read",
    "sales:write",
    "invoicing:read",
    "invoicing:write",
    "inventory:read",
    "reporting:read",
    "ai:assist",
  ],
  aiAllowedSources: ["sales_order", "invoice", "inventory"],
};

const FINANCE_POLICY: RolePolicy = {
  key: "finance_officer",
  displayName: "Finance Officer",
  approvalLimit: 50000,
  permissions: [
    "finance:read",
    "finance:write",
    "invoicing:read",
    "invoicing:write",
    "procurement:read",
    "approvals:read",
    "approvals:decide",
    "reporting:read",
    "ai:assist",
  ],
  aiAllowedSources: ["journal_entry", "invoice", "purchase_order", "policy"],
};

const VIEWER_POLICY: RolePolicy = {
  key: "viewer",
  displayName: "Viewer",
  approvalLimit: 0,
  permissions: [
    "reporting:read",
    "procurement:read",
    "inventory:read",
    "sales:read",
    "ai:assist",
  ],
  aiAllowedSources: ["policy"],
};

export const ROLE_POLICIES: Record<ErpRoleKey, RolePolicy> = {
  erp_admin: ADMIN_POLICY,
  admin: ADMIN_POLICY,
  procurement_officer: PROCUREMENT_POLICY,
  procurement: PROCUREMENT_POLICY,
  warehouse_operator: WAREHOUSE_POLICY,
  warehouse: WAREHOUSE_POLICY,
  sales_user: SALES_POLICY,
  sales: SALES_POLICY,
  finance_officer: FINANCE_POLICY,
  finance: FINANCE_POLICY,
  viewer: VIEWER_POLICY,
  department_manager: {
    key: "department_manager",
    displayName: "Department Manager",
    approvalLimit: 25000,
    permissions: [
      "procurement:read",
      "procurement:write",
      "inventory:read",
      "sales:read",
      "approvals:read",
      "approvals:decide",
      "reporting:read",
      "ai:assist",
    ],
    aiAllowedSources: ["purchase_order", "inventory", "policy"],
  },
};

export function hasPermission(role: ErpRoleKey, moduleName: string, action: string): boolean {
  const policy = ROLE_POLICIES[role];
  if (!policy) return false;
  return policy.permissions.includes(`${moduleName}:${action}`);
}
