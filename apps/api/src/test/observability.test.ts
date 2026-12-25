import { describe, it, expect } from "vitest";
import request from "supertest";
import { app } from "../app";

describe("EnterpriseX Observability, Metrics & Readiness", () => {
  it("exposes GET /ready with structured readiness status and preserves x-request-id", async () => {
    const res = await request(app)
      .get("/ready")
      .set("x-request-id", "obs-corr-777");

    expect(res.status).toBe(200);
    expect(res.headers["x-request-id"]).toBe("obs-corr-777");
    expect(res.body.status).toBe("ready");
    expect(res.body.checks.config).toBe("ok");
    expect(res.body.requestId).toBe("obs-corr-777");
  });

  it("exposes GET /metrics in text/plain Prometheus format containing http_requests_total", async () => {
    // Trigger at least one request first
    await request(app).get("/health").set("x-request-id", "obs-health-1");

    const metricsRes = await request(app)
      .get("/metrics")
      .set("x-request-id", "obs-metrics-1");

    expect(metricsRes.status).toBe(200);
    expect(metricsRes.headers["x-request-id"]).toBe("obs-metrics-1");
    expect(metricsRes.headers["content-type"]).toContain("text/plain");
    expect(metricsRes.text).toContain("http_requests_total");
    expect(metricsRes.text).toContain("http_request_duration_ms_bucket");
    expect(metricsRes.text).toContain("ai_requests_total");
    expect(metricsRes.text).toContain("p2p_workflows_total");
  });
});
