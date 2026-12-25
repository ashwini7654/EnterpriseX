import { Router } from "express";
import { z } from "zod";
import { validateRequest } from "../../middleware/validate";
import { AppError } from "../../middleware/errorHandler";
import { requireAuth } from "../../middleware/auth";
import { ErpRoleKey, ROLE_POLICIES } from "./rbac";
import { tokenStore } from "./token.service";

const loginSchema = z.object({
  role: z.enum([
    "procurement_officer",
    "warehouse_operator",
    "sales_user",
    "finance_officer",
    "department_manager",
    "erp_admin",
  ]),
  tenantId: z.string().min(2).default("tenant-alpha"),
  branch: z.string().min(2).default("NA-EAST"),
  department: z.string().min(2).default("Operations"),
  warehouses: z.array(z.string()).default(["WH-NYC-01"]),
});

const refreshSchema = z.object({
  refreshToken: z.string().min(10),
});

export const authRouter = Router();

authRouter.post("/login", validateRequest({ body: loginSchema }), (req, res) => {
  const { role, tenantId, branch, department, warehouses } = req.body as z.infer<
    typeof loginSchema
  >;
  const policy = ROLE_POLICIES[role as ErpRoleKey];
  const session = tokenStore.issueSession({
    sub: `usr-${role}`,
    email: `${role}@enterprisex.io`,
    role,
    tenantId,
    branch,
    department,
    warehouses,
  });

  res.json({
    success: true,
    data: {
      accessToken: session.accessToken,
      refreshToken: session.refreshToken,
      expiresIn: session.expiresIn,
      role: policy.key,
      displayName: policy.displayName,
      tenantId,
      branch,
      warehouses,
    },
    requestId: req.requestId,
  });
});

authRouter.post(
  "/refresh",
  validateRequest({ body: refreshSchema }),
  (req, res, next) => {
    const { refreshToken } = req.body as z.infer<typeof refreshSchema>;
    const rotated = tokenStore.refreshSession(refreshToken);
    if (!rotated) {
      next(new AppError(401, "INVALID_REFRESH_TOKEN", "Refresh token is invalid or expired"));
      return;
    }
    res.json({
      success: true,
      data: {
        accessToken: rotated.accessToken,
        refreshToken: rotated.refreshToken,
        expiresIn: rotated.expiresIn,
      },
      requestId: req.requestId,
    });
  }
);

authRouter.post("/logout", requireAuth, (req, res) => {
  const refreshToken =
    typeof req.body?.refreshToken === "string" ? req.body.refreshToken : undefined;
  tokenStore.logout(req.user?.jti, refreshToken);
  res.json({
    success: true,
    message: "Session revoked",
    requestId: req.requestId,
  });
});
