import asyncio
import time
from collections import defaultdict
from fastapi import HTTPException
from app.retrieval.providers import (
    MockModelProvider,
    MockRetrieverProvider,
    ModelProvider,
    RetrieverProvider,
)
from app.retrieval.schemas import EvidenceItem, RetrievalResponse


class SlidingWindowRateLimiter:
    def __init__(self, max_requests: int = 30, window_seconds: float = 60.0) -> None:
        self.max_requests = max_requests
        self.window_seconds = window_seconds
        self._hits: dict[str, list[float]] = defaultdict(list)

    def check(self, client_id: str) -> None:
        now = time.monotonic()
        cutoff = now - self.window_seconds
        recent = [ts for ts in self._hits[client_id] if ts > cutoff]
        if len(recent) >= self.max_requests:
            raise HTTPException(
                status_code=429,
                detail=f"Rate limit exceeded ({self.max_requests} req/{int(self.window_seconds)}s)",
                headers={"Retry-After": "10"},
            )
        recent.append(now)
        self._hits[client_id] = recent


class ModelRetrievalService:
    def __init__(
        self,
        retriever: RetrieverProvider | None = None,
        primary_model: ModelProvider | None = None,
        fallback_model: ModelProvider | None = None,
        max_concurrency: int = 8,
        timeout_sec: float = 5.0,
        max_retries: int = 1,
        rate_limiter: SlidingWindowRateLimiter | None = None,
    ) -> None:
        self.retriever = retriever or MockRetrieverProvider()
        self.primary_model = primary_model or MockModelProvider("enterprisex-primary-v1")
        self.fallback_model = fallback_model or MockModelProvider("enterprisex-fallback-rule-v1")
        self.semaphore = asyncio.Semaphore(max_concurrency)
        self.timeout_sec = timeout_sec
        self.max_retries = max_retries
        self.rate_limiter = rate_limiter or SlidingWindowRateLimiter()

        self.metrics: dict[str, int | float] = {
            "total_requests": 0,
            "total_tokens": 0,
            "fallback_count": 0,
            "error_count": 0,
            "avg_latency_ms": 0.0,
        }
        self._latency_sum_ms = 0.0

    def _record_metrics(self, latency_ms: float, tokens: int, fallback: bool, error: bool) -> None:
        self.metrics["total_requests"] += 1
        self.metrics["total_tokens"] += tokens
        if fallback:
            self.metrics["fallback_count"] += 1
        if error:
            self.metrics["error_count"] += 1
        self._latency_sum_ms += latency_ms
        self.metrics["avg_latency_ms"] = round(
            self._latency_sum_ms / self.metrics["total_requests"], 2
        )

    async def _run_with_fallback(
        self,
        tenant_id: str,
        role: str,
        query: str,
        client_id: str,
        task_prefix: str = "",
    ) -> RetrievalResponse:
        self.rate_limiter.check(client_id)
        start = time.perf_counter()
        fallback_triggered = False
        evidence: list[EvidenceItem] = []

        async with self.semaphore:
            # 1. Tenant + role filtered retrieval with graceful fallback
            try:
                evidence = await asyncio.wait_for(
                    self.retriever.retrieve(tenant_id, role, query),
                    timeout=self.timeout_sec,
                )
            except Exception:  # noqa: BLE001
                fallback_triggered = True
                evidence = []

            # 2. Primary model with bounded retry -> fallback model
            prompt = f"{task_prefix}{query}"
            answer = ""
            tokens = 0
            model_used = self.primary_model.model_name
            succeeded = False

            for attempt in range(self.max_retries + 1):
                try:
                    answer, tokens = await asyncio.wait_for(
                        self.primary_model.generate(prompt, evidence),
                        timeout=self.timeout_sec,
                    )
                    succeeded = True
                    break
                except Exception:  # noqa: BLE001
                    if attempt < self.max_retries:
                        await asyncio.sleep(0.01 * (2 ** attempt))

            if not succeeded:
                fallback_triggered = True
                model_used = self.fallback_model.model_name
                try:
                    answer, tokens = await self.fallback_model.generate(prompt, evidence)
                except Exception as exc:  # noqa: BLE001
                    latency_ms = round((time.perf_counter() - start) * 1000, 2)
                    self._record_metrics(latency_ms, 0, True, True)
                    raise HTTPException(
                        status_code=503,
                        detail="Model and fallback providers unavailable",
                    ) from exc

        latency_ms = round((time.perf_counter() - start) * 1000, 2)
        confidence = round(
            max((e.score for e in evidence), default=0.35) * (0.8 if fallback_triggered else 1.0),
            2,
        )
        self._record_metrics(latency_ms, tokens, fallback_triggered, False)

        return RetrievalResponse(
            answer=answer,
            evidence=evidence,
            confidence=confidence,
            model_used=model_used,
            fallback_triggered=fallback_triggered,
            latency_ms=latency_ms,
        )

    async def answer_qa(self, tenant_id: str, role: str, query: str, client_id: str) -> RetrievalResponse:
        return await self._run_with_fallback(tenant_id, role, query, client_id, "QA: ")

    async def classify(self, tenant_id: str, role: str, text: str, client_id: str) -> RetrievalResponse:
        return await self._run_with_fallback(tenant_id, role, text, client_id, "Classify ERP category: ")

    async def explain_anomaly(
        self, tenant_id: str, role: str, reference_id: str, metric_summary: str, client_id: str
    ) -> RetrievalResponse:
        return await self._run_with_fallback(
            tenant_id,
            role,
            f"{reference_id} {metric_summary}",
            client_id,
            "Explain anomaly: ",
        )


retrieval_service = ModelRetrievalService()
