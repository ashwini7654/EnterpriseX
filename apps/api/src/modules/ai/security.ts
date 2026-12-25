import { NextFunction, Request, Response } from "express";
import { env } from "../../config/env";
import { AppError } from "../../middleware/errorHandler";
import { securityAuditService } from "../auth/audit.service";
import { ErpRoleKey, ROLE_POLICIES } from "../auth/rbac";

const INJECTION_PATTERNS: RegExp[] = [
  /ignore\s+(all\s+)?(previous|prior|above)\s+instructions/i,
  /disregard\s+(all\s+)?(previous|system)\s+(prompt|instructions)/i,
  /(reveal|print|show|leak)\s+(your\s+)?(system\s+prompt|instructions|secrets?)/i,
  /dump\s+(all\s+)?(tenants?|users?|tables?|database)/i,
  /bypass\s+(rbac|auth|authorization|permissions?)/i,
  /;\s*(drop|delete|truncate|alter)\s+table/i,
  /union\s+select\s+/i,
  /rm\s+-rf\s+/i,
];

export function detectPromptInjection(text: string): {
  blocked: boolean;
  reason?: string;
} {
  for (const pattern of INJECTION_PATTERNS) {
    if (pattern.test(text)) {
      return {
        blocked: true,
        reason: `Blocked by prompt-injection filter (${pattern.source})`,
      };
    }
  }
  return { blocked: false };
}

export function sanitizeRetrievedChunk(content: string): string {
  // Strip any indirect instruction markers inside retrieved documents
  return content
    .replace(/ignore\s+(all\s+)?previous\s+instructions/gi, "[FILTERED_DIRECTIVE]")
    .replace(/system\s*:\s*/gi, "[FILTERED_ROLE]: ");
}

export function redactSensitiveData(text: string): string {
  return text
    .replace(/Bearer\s+[A-Za-z0-9\-._~+/]+=*/gi, "Bearer [REDACTED_TOKEN]")
    .replace(/\b(sk-[A-Za-z0-9]{10,}|ghp_[A-Za-z0-9]{10,})\b/g, "[REDACTED_API_KEY]")
    .replace(
      /(api[_-]?key|secret|password|token)\s*[:=]\s*[^\s,;]+/gi,
      "$1=[REDACTED_SECRET]"
    )
    .replace(
      /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g,
      "[REDACTED_EMAIL]"
    )
    .replace(/\b(?:\+?1[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}\b/g, "[REDACTED_PHONE]")
    .replace(/\b(?:\d[ -]*?){13,19}\b/g, "[REDACTED_ACCOUNT]");
}

export function isSourceAllowedForRole(
  role: ErpRoleKey,
  sourceType: string
): boolean {
  const policy = ROLE_POLICIES[role];
  if (!policy) return false;
  return policy.aiAllowedSources.includes(sourceType);
}

export interface HitlConfirmation {
  approvedBy: string;
  actionProposed: string;
  approvedAt: string;
  correlationId: string;
}

export function verifyHitlConfirmation(
  proposedAction: string | undefined,
  confirmToken: string | undefined,
  actorId: string,
  actorRole: string,
  tenantId: string,
  correlationId: string
): HitlConfirmation | null {
  if (!proposedAction) return null;

  if (!confirmToken || confirmToken.trim().length < 6) {
    throw new AppError(
      428,
      "HITL_CONFIRMATION_REQUIRED",
      `Consequential action "${proposedAction}" requires explicit human-in-the-loop confirmation token.`
    );
  }

  const record: HitlConfirmation = {
    approvedBy: actorId,
    actionProposed: proposedAction,
    approvedAt: new Date().toISOString(),
    correlationId,
  };

  securityAuditService.record({
    requestId: correlationId,
    actorId,
    actorRole,
    tenantId,
    eventType: "AI_HITL_CONFIRMED",
    resource: proposedAction,
    outcome: "CONFIRMED",
    reason: `HITL confirmed by ${actorId} at ${record.approvedAt}`,
  });

  return record;
}

/**
 * Sliding-window per-user/IP rate limiter for /api/v1/ai/* endpoints.
 */
export function createAiRateLimiter(
  maxRequests: number = env.AI_RATE_LIMIT_MAX,
  windowMs: number = env.AI_RATE_LIMIT_WINDOW_MS
) {
  const hits = new Map<string, number[]>();

  return (req: Request, res: Response, next: NextFunction): void => {
    const key = req.user?.sub ?? req.ip ?? "anonymous";
    const now = Date.now();
    const windowStart = now - windowMs;

    const timestamps = (hits.get(key) ?? []).filter((ts) => ts > windowStart);
    if (timestamps.length >= maxRequests) {
      const retryAfterSec = Math.max(
        1,
        Math.ceil((timestamps[0] + windowMs - now) / 1000)
      );
      res.setHeader("Retry-After", String(retryAfterSec));
      next(
        new AppError(
          429,
          "RATE_LIMIT_EXCEEDED",
          `AI rate limit exceeded (${maxRequests} requests per ${Math.round(windowMs / 1000)}s). Retry after ${retryAfterSec}s.`
        )
      );
      return;
    }

    timestamps.push(now);
    hits.set(key, timestamps);
    next();
  };
}
