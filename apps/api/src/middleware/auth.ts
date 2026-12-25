import { NextFunction, Request, Response } from "express";
import { AppError } from "./errorHandler";
import {
  AuthUserClaims,
  tokenStore,
  verifyJwt,
} from "../modules/auth/token.service";
import { hasPermission } from "../modules/auth/rbac";
import { securityAuditService } from "../modules/auth/audit.service";

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: AuthUserClaims;
    }
  }
}

function extractToken(req: Request): string | null {
  const authHeader = req.header("authorization");
  if (authHeader && authHeader.startsWith("Bearer ")) {
    return authHeader.slice(7).trim();
  }
  const cookieHeader = req.header("cookie") ?? "";
  const match = cookieHeader.match(/(?:^|;\s*)enterprisex_token=([^;]+)/);
  return match ? decodeURIComponent(match[1]) : null;
}

export function requireAuth(
  req: Request,
  _res: Response,
  next: NextFunction
): void {
  const token = extractToken(req);
  if (!token) {
    next(new AppError(401, "UNAUTHORIZED", "Missing or invalid authentication token"));
    return;
  }

  try {
    const claims = verifyJwt(token);
    if (tokenStore.isAccessTokenRevoked(claims.jti)) {
      next(new AppError(401, "TOKEN_REVOKED", "Access token has been revoked"));
      return;
    }
    req.user = claims;
    next();
  } catch {
    next(new AppError(401, "UNAUTHORIZED", "Invalid or expired access token"));
  }
}

export function requirePermission(moduleName: string, action: string) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const user = req.user;
    if (!user) {
      next(new AppError(401, "UNAUTHORIZED", "Authentication required"));
      return;
    }

    if (!hasPermission(user.role, moduleName, action)) {
      securityAuditService.record({
        requestId: req.requestId,
        actorId: user.sub,
        actorRole: user.role,
        tenantId: user.tenantId,
        eventType: "AUTHZ_DENIED",
        resource: `${moduleName}:${action}`,
        outcome: "403_FORBIDDEN",
        reason: `Role ${user.role} lacks ${moduleName}:${action}`,
      });
      next(
        new AppError(
          403,
          "FORBIDDEN",
          `Role ${user.role} is not permitted to perform ${moduleName}:${action}`
        )
      );
      return;
    }

    next();
  };
}

export function requireWarehouseScope() {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const user = req.user;
    if (!user) {
      next(new AppError(401, "UNAUTHORIZED", "Authentication required"));
      return;
    }
    if (user.role === "erp_admin" || user.role === "admin") {
      next();
      return;
    }

    const targetWarehouse =
      (typeof req.body?.warehouse === "string" && req.body.warehouse) ||
      (typeof req.query?.warehouse === "string" && req.query.warehouse);

    if (targetWarehouse && !user.warehouses.includes(targetWarehouse)) {
      securityAuditService.record({
        requestId: req.requestId,
        actorId: user.sub,
        actorRole: user.role,
        tenantId: user.tenantId,
        eventType: "AUTHZ_DENIED",
        resource: `warehouse:${targetWarehouse}`,
        outcome: "403_FORBIDDEN",
        reason: `User warehouse scope does not include ${targetWarehouse}`,
      });
      next(
        new AppError(
          403,
          "SCOPE_FORBIDDEN",
          `Access denied for warehouse ${targetWarehouse}`
        )
      );
      return;
    }

    next();
  };
}
