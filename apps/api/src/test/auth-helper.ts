import request from "supertest";
import { app } from "../app";
import { SignupRole } from "../modules/auth/rbac";

const ROLE_MAP: Record<string, SignupRole> = {
  erp_admin: "admin",
  admin: "admin",
  finance_officer: "finance",
  finance: "finance",
  procurement_officer: "procurement",
  procurement: "procurement",
  sales_user: "sales",
  sales: "sales",
  warehouse_operator: "warehouse",
  warehouse: "warehouse",
  viewer: "viewer",
};

export async function registerAndLogin(
  role: string,
  options: { tenantId?: string; warehouses?: string[]; emailSuffix?: string } = {}
): Promise<string> {
  const mappedRole: SignupRole = ROLE_MAP[role] ?? "admin";
  const uniqueSuffix = options.emailSuffix ?? `${role}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const email = `${uniqueSuffix}@enterprisex.io`;
  const password = "EnterpriseX#2026";

  await request(app).post("/api/v1/auth/signup").send({
    fullName: `Test ${mappedRole}`,
    email,
    password,
    role: mappedRole,
  });

  const loginRes = await request(app).post("/api/v1/auth/login").send({
    email,
    password,
    tenantId: options.tenantId ?? "tenant-alpha",
    warehouses: options.warehouses ?? ["WH-NYC-01"],
  });

  return loginRes.body.data.accessToken as string;
}
