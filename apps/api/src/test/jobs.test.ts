import { describe, it, expect, beforeAll } from "vitest";
import request from "supertest";
import { app } from "../app";
import { registerAndLogin } from "./auth-helper";

describe("EnterpriseX Background Jobs & Dead-Letter Recovery", () => {
  let adminToken = "";

  beforeAll(async () => {
    adminToken = await registerAndLogin("erp_admin");
  });

  it("enqueues retry-safe jobs idempotently and deduplicates repeated keys", async () => {
    const payload = {
      idempotencyKey: "job-idem-email-001",
      type: "email.send",
      data: {
        to: "vendor@apexprecision.com",
        subject: "PO-2026-0841 Approved",
        body: "Purchase order approved for fulfillment.",
      },
    };

    const first = await request(app)
      .post("/api/v1/jobs/enqueue")
      .set("Authorization", `Bearer ${adminToken}`)
      .send(payload);

    expect(first.status).toBe(202);
    expect(first.body.data.deduplicated).toBe(false);
    expect(first.body.data.status).toBe("completed");

    const second = await request(app)
      .post("/api/v1/jobs/enqueue")
      .set("Authorization", `Bearer ${adminToken}`)
      .send(payload);

    expect(second.status).toBe(200);
    expect(second.body.data.deduplicated).toBe(true);
    expect(second.body.data.jobId).toBe(first.body.data.jobId);
  });

  it("records exhausted jobs in DLQ and supports controlled recovery", async () => {
    const failedRes = await request(app)
      .post("/api/v1/jobs/enqueue")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        idempotencyKey: "job-idem-dlq-001",
        type: "email.send",
        data: {
          to: "vendor@apexprecision.com",
          subject: "DLQ Test",
          body: "Testing DLQ capture.",
        },
        simulatePermanentFailure: true,
      });

    expect(failedRes.status).toBe(202);
    expect(failedRes.body.data.status).toBe("failed_to_dlq");
    const jobId = failedRes.body.data.jobId as string;

    const dlqList = await request(app)
      .get("/api/v1/jobs/dlq")
      .set("Authorization", `Bearer ${adminToken}`);
    expect(dlqList.status).toBe(200);
    expect(dlqList.body.data.some((j: { id: string }) => j.id === jobId)).toBe(true);

    const retryRes = await request(app)
      .post(`/api/v1/jobs/dlq/${jobId}/retry`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(retryRes.status).toBe(200);
    expect(retryRes.body.data.recoveredAt).toBeDefined();

    const dlqAfter = await request(app)
      .get("/api/v1/jobs/dlq")
      .set("Authorization", `Bearer ${adminToken}`);
    expect(dlqAfter.body.data.some((j: { id: string }) => j.id === jobId)).toBe(false);
  });
});
