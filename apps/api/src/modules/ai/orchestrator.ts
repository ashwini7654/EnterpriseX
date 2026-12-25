import { env } from "../../config/env";
import { PgVectorRetrievalService } from "../../db/retrieval";
import { AppError } from "../../middleware/errorHandler";
import { securityAuditService } from "../auth/audit.service";
import { ErpRoleKey, ROLE_POLICIES } from "../auth/rbac";
import {
  AiAssistOutput,
  AiAssistRequest,
  aiAssistOutputSchema,
} from "./ai.schema";
import { resolvePromptTemplate } from "./prompts";
import { metricsRegistry } from "../observability/metrics";
import {
  LlmProvider,
  MockLlmProvider,
  OpenAiCompatibleProvider,
} from "./provider";
import {
  detectPromptInjection,
  isSourceAllowedForRole,
  redactSensitiveData,
  sanitizeRetrievedChunk,
  verifyHitlConfirmation,
} from "./security";

export interface AiRequestMetadata {
  requestId: string;
  timestamp: string;
  promptVersion: string;
  provider: string;
  model: string;
  latencyMs: number;
  tokenEstimate: number;
  status: "success" | "degraded" | "error" | "blocked";
}

export interface OrchestratorOptions {
  aiEnabled?: boolean;
  provider?: LlmProvider;
  timeoutMs?: number;
  maxTokens?: number;
  maxRetries?: number;
  retryBaseDelayMs?: number;
  model?: string;
  actorId?: string;
  role?: ErpRoleKey;
  tenantId?: string;
  retrieval?: PgVectorRetrievalService;
}

export class AiOrchestrator {
  private metadataLog: AiRequestMetadata[] = [];
  public readonly defaultRetrieval = new PgVectorRetrievalService();

  private getDefaultProvider(): LlmProvider {
    if (env.LLM_PROVIDER === "openai-compatible") {
      return new OpenAiCompatibleProvider(env.LLM_BASE_URL, env.LLM_API_KEY);
    }
    return new MockLlmProvider();
  }

  private recordMetadata(entry: AiRequestMetadata): void {
    metricsRegistry.recordAi(entry.status, entry.status === "degraded");
    this.metadataLog.unshift(entry);
    if (this.metadataLog.length > 100) {
      this.metadataLog.length = 100;
    }
  }

  listMetadata(): AiRequestMetadata[] {
    return [...this.metadataLog];
  }

  async assist(
    input: AiAssistRequest,
    correlationId: string,
    overrides: OrchestratorOptions = {}
  ): Promise<AiAssistOutput> {
    const start = Date.now();
    const isEnabled = overrides.aiEnabled ?? env.AI_ENABLED;
    const provider = overrides.provider ?? this.getDefaultProvider();
    const model = overrides.model ?? env.LLM_MODEL;
    const timeoutMs = overrides.timeoutMs ?? env.LLM_TIMEOUT_MS;
    const maxTokens = overrides.maxTokens ?? env.LLM_MAX_TOKENS;
    const maxRetries = overrides.maxRetries ?? 2;
    const retryBaseDelayMs = overrides.retryBaseDelayMs ?? 50;
    const role: ErpRoleKey = overrides.role ?? "erp_admin";
    const tenantId = overrides.tenantId ?? "tenant-alpha";
    const actorId = overrides.actorId ?? `usr-${role}`;
    const retrieval = overrides.retrieval ?? this.defaultRetrieval;
    const template = resolvePromptTemplate(input.promptId, input.module);

    if (!isEnabled) {
      this.recordMetadata({
        requestId: correlationId,
        timestamp: new Date().toISOString(),
        promptVersion: template.fullVersion,
        provider: provider.name,
        model,
        latencyMs: Date.now() - start,
        tokenEstimate: 0,
        status: "degraded",
      });
      throw new AppError(
        503,
        "AI_DISABLED",
        "AI Copilot is currently disabled by feature flag. Core ERP APIs remain operational."
      );
    }

    // 1. Prompt-injection filter
    const injectionCheck = detectPromptInjection(input.query);
    if (injectionCheck.blocked) {
      securityAuditService.record({
        requestId: correlationId,
        actorId,
        actorRole: role,
        tenantId,
        eventType: "AI_BLOCKED",
        resource: "ai:assist",
        outcome: "400_BLOCKED",
        reason: injectionCheck.reason ?? "Prompt injection detected",
      });
      this.recordMetadata({
        requestId: correlationId,
        timestamp: new Date().toISOString(),
        promptVersion: template.fullVersion,
        provider: provider.name,
        model,
        latencyMs: Date.now() - start,
        tokenEstimate: 0,
        status: "blocked",
      });
      throw new AppError(
        400,
        "PROMPT_INJECTION_BLOCKED",
        "Request blocked by AI security policy: unsafe instruction pattern detected."
      );
    }

    // 2. HITL confirmation gate for consequential actions
    const hitlRecord = verifyHitlConfirmation(
      input.proposedAction,
      input.confirmationToken,
      actorId,
      role,
      tenantId,
      correlationId
    );

    // 3. Sensitive-data redaction before retrieval & LLM call
    const sanitizedQuery = redactSensitiveData(input.query);

    // 4. Tenant- and role-isolated retrieval + allowlist filtering
    const roleDisplayName = ROLE_POLICIES[role]?.displayName ?? role;
    const rawChunks = await retrieval.search({
      tenantId,
      role: roleDisplayName,
      query: sanitizedQuery,
      topK: 3,
    });
    const allowedChunks = rawChunks.filter((r) =>
      isSourceAllowedForRole(role, r.chunk.sourceType)
    );
    const contextSnippet = allowedChunks
      .map(
        (r) =>
          `[${r.chunk.sourceRef}] ${redactSensitiveData(
            sanitizeRetrievedChunk(r.chunk.content)
          )}`
      )
      .join("\n");

    const enrichedPrompt = contextSnippet
      ? `[Role: ${roleDisplayName} | Module: ${input.module}]\nContext:\n${contextSnippet}\n\nQuery: ${sanitizedQuery}`
      : `[Role: ${roleDisplayName} | Module: ${input.module}] ${sanitizedQuery}`;

    let lastError: unknown;
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        const result = await Promise.race([
          provider.generate({
            systemPrompt: template.systemPrompt,
            userPrompt: enrichedPrompt,
            maxTokens,
            timeoutMs,
            model,
          }),
          new Promise<never>((_, reject) =>
            setTimeout(() => reject(new Error("LLM_TIMEOUT")), timeoutMs)
          ),
        ]);

        const retrievalCitations = allowedChunks.map((c) => c.chunk.sourceRef);
        const mergedCitations = Array.from(
          new Set([...retrievalCitations, ...result.citations])
        );

        const output = aiAssistOutputSchema.parse({
          answer: redactSensitiveData(result.content),
          citations: mergedCitations,
          promptVersion: template.fullVersion,
          correlationId,
          provider: result.provider,
          model: result.model,
          tokenEstimate: result.tokenEstimate,
          redactedPrompt: sanitizedQuery,
          hitlConfirmed: Boolean(hitlRecord),
        });

        this.recordMetadata({
          requestId: correlationId,
          timestamp: new Date().toISOString(),
          promptVersion: template.fullVersion,
          provider: result.provider,
          model: result.model,
          latencyMs: Date.now() - start,
          tokenEstimate: result.tokenEstimate,
          status: "success",
        });

        return output;
      } catch (err) {
        lastError = err;
        if (attempt < maxRetries) {
          const delay = retryBaseDelayMs * Math.pow(2, attempt);
          await new Promise((resolve) => setTimeout(resolve, delay));
        }
      }
    }

    this.recordMetadata({
      requestId: correlationId,
      timestamp: new Date().toISOString(),
      promptVersion: template.fullVersion,
      provider: provider.name,
      model,
      latencyMs: Date.now() - start,
      tokenEstimate: 0,
      status: "error",
    });

    const isTimeout =
      lastError instanceof Error && lastError.message === "LLM_TIMEOUT";
    throw new AppError(
      isTimeout ? 504 : 502,
      isTimeout ? "AI_PROVIDER_TIMEOUT" : "AI_PROVIDER_UNAVAILABLE",
      isTimeout
        ? "AI provider timed out while generating a response"
        : "AI provider is temporarily unavailable"
    );
  }
}

export const aiOrchestrator = new AiOrchestrator();
