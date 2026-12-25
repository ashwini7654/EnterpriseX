export type ErpRoleKey =
  | "procurement_officer"
  | "warehouse_operator"
  | "sales_user"
  | "finance_officer"
  | "department_manager"
  | "erp_admin";

export interface RolePolicy {
  key: ErpRoleKey;
  displayName: string;
  approvalLimit: number | null; // null = unlimited
  permissions: string[];
  aiAllowedSources: string[];
}

export const ROLE_POLICIES: Record<ErpRoleKey, RolePolicy> = {
  erp_admin: {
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
  },
  procurement_officer: {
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
  },
  warehouse_operator: {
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
  },
  sales_user: {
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
  },
  finance_officer: {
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
  },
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
