import { env } from "../../config/env";
import { AppError } from "../../middleware/errorHandler";
import {
  AiAssistOutput,
  AiAssistRequest,
  aiAssistOutputSchema,
} from "./ai.schema";
import { resolvePromptTemplate } from "./prompts";
import {
  LlmProvider,
  MockLlmProvider,
  OpenAiCompatibleProvider,
} from "./provider";

export interface AiRequestMetadata {
  requestId: string;
  timestamp: string;
  promptVersion: string;
  provider: string;
  model: string;
  latencyMs: number;
  tokenEstimate: number;
  status: "success" | "degraded" | "error";
}

export interface OrchestratorOptions {
  aiEnabled?: boolean;
  provider?: LlmProvider;
  timeoutMs?: number;
  maxTokens?: number;
  maxRetries?: number;
  retryBaseDelayMs?: number;
  model?: string;
}

export class AiOrchestrator {
  private metadataLog: AiRequestMetadata[] = [];

  private getDefaultProvider(): LlmProvider {
    if (env.LLM_PROVIDER === "openai-compatible") {
      return new OpenAiCompatibleProvider(env.LLM_BASE_URL, env.LLM_API_KEY);
    }
    return new MockLlmProvider();
  }

  private recordMetadata(entry: AiRequestMetadata): void {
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

    let lastError: unknown;
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        const result = await Promise.race([
          provider.generate({
            systemPrompt: template.systemPrompt,
            userPrompt: `[Role: ${input.role} | Module: ${input.module}] ${input.query}`,
            maxTokens,
            timeoutMs,
            model,
          }),
          new Promise<never>((_, reject) =>
            setTimeout(() => reject(new Error("LLM_TIMEOUT")), timeoutMs)
          ),
        ]);

        const output = aiAssistOutputSchema.parse({
          answer: result.content,
          citations: result.citations,
          promptVersion: template.fullVersion,
          correlationId,
          provider: result.provider,
          model: result.model,
          tokenEstimate: result.tokenEstimate,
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
