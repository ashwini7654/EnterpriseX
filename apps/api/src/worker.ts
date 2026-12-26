import { Worker } from "bullmq";
import IORedis from "ioredis";
import { env } from "./config/env";
import { erpJobQueue, ErpJobPayload, processErpJob } from "./modules/jobs/queue";

if (!env.REDIS_URL) {
  console.error(JSON.stringify({ level: "error", msg: "REDIS_URL is required to start BullMQ worker" }));
  process.exit(1);
}

const connection = new IORedis(env.REDIS_URL, { maxRetriesPerRequest: null });

const worker = new Worker<ErpJobPayload>(
  "enterprisex-jobs",
  async (job) => {
    await processErpJob(job.data);
  },
  { connection, concurrency: 5 }
);

worker.on("completed", (job) => {
  console.info(JSON.stringify({ level: "info", event: "job_completed", jobId: job.id, type: job.name }));
});

worker.on("failed", (job, err) => {
  console.error(
    JSON.stringify({
      level: "error",
      event: "job_failed",
      jobId: job?.id,
      attemptsMade: job?.attemptsMade,
      error: err.message,
    })
  );
  if (job && job.attemptsMade >= (job.opts.attempts ?? 3)) {
    erpJobQueue.recordDeadLetter({
      id: String(job.id),
      idempotencyKey: job.data.idempotencyKey,
      tenantId: job.data.tenantId,
      type: job.data.type,
      data: job.data.data,
      attempts: job.attemptsMade,
      error: err.message,
      failedAt: new Date().toISOString(),
    });
  }
});

async function shutdown(signal: string) {
  console.info(JSON.stringify({ level: "info", event: "worker_shutdown", signal }));
  await worker.close();
  await connection.quit();
  process.exit(0);
}

process.on("SIGTERM", () => void shutdown("SIGTERM"));
process.on("SIGINT", () => void shutdown("SIGINT"));

console.info(JSON.stringify({ level: "info", event: "worker_started", queue: "enterprisex-jobs" }));
