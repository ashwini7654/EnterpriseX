import { NextFunction, Request, Response } from "express";

const DURATION_BUCKETS = [10, 50, 100, 250, 500, 1000];

class PrometheusMetricsRegistry {
  private httpRequests = new Map<string, number>();
  private durationBuckets = new Map<number, number>(
    DURATION_BUCKETS.map((b) => [b, 0])
  );
  private durationCount = 0;
  private durationSumMs = 0;

  private aiRequests = new Map<string, number>();
  private p2pWorkflows = new Map<string, number>();

  recordHttp(method: string, route: string, status: number, durationMs: number): void {
    const key = `method="${method}",route="${route}",status="${status}"`;
    this.httpRequests.set(key, (this.httpRequests.get(key) ?? 0) + 1);

    this.durationCount += 1;
    this.durationSumMs += durationMs;
    for (const bound of DURATION_BUCKETS) {
      if (durationMs <= bound) {
        this.durationBuckets.set(bound, (this.durationBuckets.get(bound) ?? 0) + 1);
      }
    }
  }

  recordAi(status: string, fallback: boolean): void {
    const key = `status="${status}",fallback="${String(fallback)}"`;
    this.aiRequests.set(key, (this.aiRequests.get(key) ?? 0) + 1);
  }

  recordP2pWorkflow(state: string): void {
    const key = `state="${state}"`;
    this.p2pWorkflows.set(key, (this.p2pWorkflows.get(key) ?? 0) + 1);
  }

  render(): string {
    const lines: string[] = [];

    lines.push("# HELP http_requests_total Total HTTP requests processed");
    lines.push("# TYPE http_requests_total counter");
    for (const [labels, val] of this.httpRequests.entries()) {
      lines.push(`http_requests_total{${labels}} ${val}`);
    }

    lines.push("# HELP http_request_duration_ms HTTP request latency in milliseconds");
    lines.push("# TYPE http_request_duration_ms histogram");
    for (const bound of DURATION_BUCKETS) {
      lines.push(
        `http_request_duration_ms_bucket{le="${bound}"} ${this.durationBuckets.get(bound) ?? 0}`
      );
    }
    lines.push(`http_request_duration_ms_bucket{le="+Inf"} ${this.durationCount}`);
    lines.push(`http_request_duration_ms_sum ${this.durationSumMs.toFixed(2)}`);
    lines.push(`http_request_duration_ms_count ${this.durationCount}`);

    lines.push("# HELP ai_requests_total Total AI Copilot requests");
    lines.push("# TYPE ai_requests_total counter");
    if (this.aiRequests.size === 0) {
      lines.push('ai_requests_total{status="success",fallback="false"} 0');
    } else {
      for (const [labels, val] of this.aiRequests.entries()) {
        lines.push(`ai_requests_total{${labels}} ${val}`);
      }
    }

    lines.push("# HELP p2p_workflows_total Total Purchase-to-Pay workflow transitions");
    lines.push("# TYPE p2p_workflows_total counter");
    if (this.p2pWorkflows.size === 0) {
      lines.push('p2p_workflows_total{state="COMPLETED"} 0');
    } else {
      for (const [labels, val] of this.p2pWorkflows.entries()) {
        lines.push(`p2p_workflows_total{${labels}} ${val}`);
      }
    }

    return lines.join("\n") + "\n";
  }
}

export const metricsRegistry = new PrometheusMetricsRegistry();

export function metricsMiddleware(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  const start = Date.now();
  res.on("finish", () => {
    const durationMs = Date.now() - start;
    const route = req.route?.path
      ? `${req.baseUrl}${req.route.path}`
      : req.path || "unknown";
    metricsRegistry.recordHttp(req.method, route, res.statusCode, durationMs);
  });
  next();
}
