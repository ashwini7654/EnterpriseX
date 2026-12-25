import { NextFunction, Request, Response, Router } from "express";
import { z } from "zod";
import { validateRequest } from "../../middleware/validate";
import { AppError } from "../../middleware/errorHandler";
import { requireAuth } from "../../middleware/auth";
import { hashPassword, verifyPassword } from "./password";
import { tokenStore, verifyJwt } from "./token.service";
import { toPublicUser, userRepository } from "./user.repository";

const signupSchema = z.object({
  fullName: z.string().min(2, "Full name must be at least 2 characters").max(120),
  email: z.string().email("Enter a valid work email address"),
  password: z.string().min(8, "Password must be at least 8 characters"),
  role: z.preprocess(
    (val) => (typeof val === "string" ? val.trim().toLowerCase() : val),
    z
      .enum(["admin", "finance", "procurement", "sales", "warehouse", "viewer"])
      .default("viewer")
  ),
  organizationId: z.string().uuid().optional(),
});

const loginSchema = z.object({
  email: z.string().email("Enter a valid email address"),
  password: z.string().min(1, "Password is required"),
  tenantId: z.string().optional(),
  warehouses: z.array(z.string()).optional(),
});

const refreshSchema = z.object({
  refreshToken: z.string().min(10),
});

const COOKIE_OPTIONS = {
  httpOnly: true,
  sameSite: "lax" as const,
  path: "/",
  secure: process.env.NODE_ENV === "production",
};

export const authRouter = Router();

authRouter.post(
  "/signup",
  validateRequest({ body: signupSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { fullName, email, password, role, organizationId } = req.body as z.infer<
        typeof signupSchema
      >;
      const passwordHash = hashPassword(password);
      const user = await userRepository.createUser({
        fullName,
        email,
        passwordHash,
        role,
        organizationId,
      });

      res.status(201).json({
        success: true,
        data: {
          user: toPublicUser(user),
        },
        requestId: req.requestId,
      });
    } catch (err) {
      next(err);
    }
  }
);

authRouter.post(
  "/login",
  validateRequest({ body: loginSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { email, password, tenantId, warehouses } = req.body as z.infer<
        typeof loginSchema
      >;

      const user = await userRepository.findByEmail(email);
      if (!user || !verifyPassword(password, user.passwordHash)) {
        throw new AppError(401, "INVALID_CREDENTIALS", "Invalid email or password");
      }

      const session = tokenStore.issueSession({
        sub: user.id,
        email: user.email,
        role: user.role,
        tenantId: tenantId ?? user.organizationId,
        branch: "NA-EAST",
        department: "Operations",
        warehouses: warehouses ?? ["WH-NYC-01"],
      });

      res.cookie("enterprisex_token", session.accessToken, {
        ...COOKIE_OPTIONS,
        maxAge: session.expiresIn * 1000,
      });
      res.cookie("enterprisex_refresh", session.refreshToken, {
        ...COOKIE_OPTIONS,
        maxAge: 7 * 24 * 3600 * 1000,
      });

      res.json({
        success: true,
        data: {
          accessToken: session.accessToken,
          refreshToken: session.refreshToken,
          expiresIn: session.expiresIn,
          user: toPublicUser(user),
        },
        requestId: req.requestId,
      });
    } catch (err) {
      next(err);
    }
  }
);

authRouter.get(
  "/me",
  requireAuth,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const user = await userRepository.findById(req.user!.sub);
      if (!user) {
        throw new AppError(401, "UNAUTHORIZED", "User account no longer exists");
      }
      res.json({
        success: true,
        data: {
          user: toPublicUser(user),
        },
        requestId: req.requestId,
      });
    } catch (err) {
      next(err);
    }
  }
);

authRouter.post(
  "/refresh",
  validateRequest({ body: refreshSchema }),
  (req: Request, res: Response, next: NextFunction) => {
    const { refreshToken } = req.body as z.infer<typeof refreshSchema>;
    const rotated = tokenStore.refreshSession(refreshToken);
    if (!rotated) {
      next(new AppError(401, "INVALID_REFRESH_TOKEN", "Refresh token is invalid or expired"));
      return;
    }

    res.cookie("enterprisex_token", rotated.accessToken, {
      ...COOKIE_OPTIONS,
      maxAge: rotated.expiresIn * 1000,
    });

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

authRouter.post("/logout", (req: Request, res: Response) => {
  // Revoke access token if present in header or cookie
  const authHeader = req.header("authorization");
  const cookieHeader = req.header("cookie") ?? "";
  const cookieTokenMatch = cookieHeader.match(/(?:^|;\s*)enterprisex_token=([^;]+)/);
  const rawToken = authHeader?.startsWith("Bearer ")
    ? authHeader.slice(7).trim()
    : cookieTokenMatch?.[1];

  if (rawToken) {
    try {
      const claims = verifyJwt(rawToken);
      tokenStore.revokeAccessToken(claims.jti);
    } catch {
      // Ignore invalid/expired token on logout
    }
  }

  const refreshToken =
    typeof req.body?.refreshToken === "string" ? req.body.refreshToken : undefined;
  tokenStore.logout(undefined, refreshToken);

  res.clearCookie("enterprisex_token", COOKIE_OPTIONS);
  res.clearCookie("enterprisex_refresh", COOKIE_OPTIONS);

  res.json({
    success: true,
    message: "Session cleared",
    requestId: req.requestId,
  });
});
