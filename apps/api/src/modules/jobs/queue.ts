import { Queue } from "bullmq";
import IORedis from "ioredis";
import { env } from "../../config/env";
import { AppError } from "../../middleware/errorHandler";
import { emailAdapter } from "../integrations/email";
import { PgVectorRetrievalService } from "../../db/retrieval";

export type ErpJobType = "email.send" | "ai.index_document";

export interface ErpJobPayload {
  idempotencyKey: string;
  tenantId: string;
  type: ErpJobType;
  data: Record<string, unknown>;
  simulatePermanentFailure?: boolean;
}

export interface DeadLetterJob {
  id: string;
  idempotencyKey: string;
  tenantId: string;
  type: ErpJobType;
  data: Record<string, unknown>;
  attempts: number;
  error: string;
  failedAt: string;
  recoveredAt?: string;
}

export interface EnqueueResult {
  jobId: string;
  deduplicated: boolean;
  status: "queued" | "completed" | "failed_to_dlq";
  mode: "bullmq" | "in-memory";
}

const retrievalIndexer = new PgVectorRetrievalService();

export async function processErpJob(payload: ErpJobPayload): Promise<void> {
  if (payload.simulatePermanentFailure) {
    throw new Error("Simulated permanent job failure for DLQ verification");
  }

  switch (payload.type) {
    case "email.send": {
      await emailAdapter.send({
        to: String(payload.data.to ?? "ops@enterprisex.io"),
        subject: String(payload.data.subject ?? "EnterpriseX Notification"),
        body: String(payload.data.body ?? "Automated ERP notification"),
        simulateTransientFailureOnce: Boolean(payload.data.simulateTransientFailureOnce),
      });
      return;
    }
    case "ai.index_document": {
      await retrievalIndexer.upsertDocument({
        tenantId: payload.tenantId,
        sourceType: String(payload.data.sourceType ?? "erp_record"),
        sourceId: String(payload.data.sourceId ?? payload.idempotencyKey),
        sourceRef: String(payload.data.sourceRef ?? payload.idempotencyKey),
        title: String(payload.data.title ?? "Indexed ERP Record"),
        content: String(payload.data.content ?? ""),
        allowedRoles: Array.isArray(payload.data.allowedRoles)
          ? (payload.data.allowedRoles as string[])
          : ["ERP Administrator"],
      });
      return;
    }
  }
}

class ErpJobQueueManager {
  private bullQueue: Queue | null = null;
  private redisConn: IORedis | null = null;
  private processedKeys = new Map<string, string>();
  private deadLetters = new Map<string, DeadLetterJob>();

  private isBullMqEnabled(): boolean {
    return Boolean(env.REDIS_URL && env.REDIS_URL.trim().length > 0 && env.NODE_ENV !== "test");
  }

  private getBullQueue(): Queue {
    if (!this.bullQueue) {
      this.redisConn = new IORedis(env.REDIS_URL, { maxRetriesPerRequest: null });
      this.bullQueue = new Queue("enterprisex-jobs", {
        connection: this.redisConn,
        defaultJobOptions: {
          attempts: 3,
          backoff: { type: "exponential", delay: 1000 },
          removeOnComplete: 100,
          removeOnFail: false,
        },
      });
    }
    return this.bullQueue;
  }

  recordDeadLetter(job: DeadLetterJob): void {
    this.deadLetters.set(job.id, job);
  }

  listDeadLetters(tenantId?: string): DeadLetterJob[] {
    const all = Array.from(this.deadLetters.values());
    return tenantId ? all.filter((j) => j.tenantId === tenantId) : all;
  }

  async enqueue(payload: ErpJobPayload): Promise<EnqueueResult> {
    const compositeKey = `${payload.tenantId}::${payload.idempotencyKey}`;

    if (this.isBullMqEnabled()) {
      const queue = this.getBullQueue();
      const existing = await queue.getJob(compositeKey);
      if (existing) {
        return {
          jobId: compositeKey,
          deduplicated: true,
          status: "queued",
          mode: "bullmq",
        };
      }
      await queue.add(payload.type, payload, { jobId: compositeKey });
      return {
        jobId: compositeKey,
        deduplicated: false,
        status: "queued",
        mode: "bullmq",
      };
    }

    // In-memory retry-safe + DLQ execution for unit tests / no-Redis dev
    const existingId = this.processedKeys.get(compositeKey);
    if (existingId) {
      return {
        jobId: existingId,
        deduplicated: true,
        status: "completed",
        mode: "in-memory",
      };
    }

    const jobId = `job-${Date.now()}-${this.processedKeys.size + 1}`;
    this.processedKeys.set(compositeKey, jobId);

    const maxAttempts = 3;
    let lastError = "Unknown error";
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        await processErpJob(payload);
        return {
          jobId,
          deduplicated: false,
          status: "completed",
          mode: "in-memory",
        };
      } catch (err) {
        lastError = err instanceof Error ? err.message : String(err);
      }
    }

    this.recordDeadLetter({
      id: jobId,
      idempotencyKey: payload.idempotencyKey,
      tenantId: payload.tenantId,
      type: payload.type,
      data: payload.data,
      attempts: maxAttempts,
      error: lastError,
      failedAt: new Date().toISOString(),
    });

    return {
      jobId,
      deduplicated: false,
      status: "failed_to_dlq",
      mode: "in-memory",
    };
  }

  async retryDeadLetter(jobId: string, clearFailureFlag = true): Promise<DeadLetterJob> {
    const dlqItem = this.deadLetters.get(jobId);
    if (!dlqItem) {
      throw new AppError(404, "DLQ_JOB_NOT_FOUND", `Dead-letter job ${jobId} not found`);
    }

    await processErpJob({
      idempotencyKey: dlqItem.idempotencyKey,
      tenantId: dlqItem.tenantId,
      type: dlqItem.type,
      data: dlqItem.data,
      simulatePermanentFailure: !clearFailureFlag,
    });

    dlqItem.recoveredAt = new Date().toISOString();
    this.deadLetters.delete(jobId);
    return dlqItem;
  }

  async close(): Promise<void> {
    if (this.bullQueue) {
      await this.bullQueue.close();
      this.bullQueue = null;
    }
    if (this.redisConn) {
      await this.redisConn.quit();
      this.redisConn = null;
    }
  }
}

export const erpJobQueue = new ErpJobQueueManager();
