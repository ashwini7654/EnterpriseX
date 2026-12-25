import asyncio
import pytest
from fastapi import HTTPException
from fastapi.testclient import TestClient
from app.main import app
from app.retrieval.providers import ModelProvider
from app.retrieval.schemas import DECISION_SUPPORT_DISCLAIMER, EvidenceItem
from app.retrieval.service import ModelRetrievalService, SlidingWindowRateLimiter

client = TestClient(app)


def test_retrieval_qa_returns_evidence_confidence_and_disclaimer() -> None:
    res = client.post(
        "/api/v1/retrieval/qa",
        json={
            "tenant_id": "tenant-alpha",
            "role": "Finance Officer",
            "query": "Summarize PO-2026-0841 approval status",
            "client_id": "test-client-qa",
        },
    )
    assert res.status_code == 200
    body = res.json()
    assert len(body["evidence"]) >= 1
    assert any(e["source_ref"] == "PO-2026-0841" for e in body["evidence"])
    assert 0.0 <= body["confidence"] <= 1.0
    assert body["disclaimer"] == DECISION_SUPPORT_DISCLAIMER
    assert body["fallback_triggered"] is False

    # Metrics endpoint tracks requests and tokens
    metrics = client.get("/api/v1/retrieval/metrics")
    assert metrics.status_code == 200
    assert metrics.json()["data"]["total_requests"] >= 1
    assert metrics.json()["data"]["total_tokens"] > 0


def test_retrieval_tenant_and_role_isolation() -> None:
    # tenant-alpha Sales User has no access to Finance/Procurement PO-2026-0841 or tenant-beta PO-2026-0999
    res = client.post(
        "/api/v1/retrieval/classify",
        json={
            "tenant_id": "tenant-alpha",
            "role": "Sales User",
            "text": "PO-2026-0999 PO-2026-0841",
            "client_id": "test-client-iso",
        },
    )
    assert res.status_code == 200
    assert res.json()["evidence"] == []


def test_retrieval_rate_limit_returns_429() -> None:
    limiter = SlidingWindowRateLimiter(max_requests=2, window_seconds=60.0)
    svc = ModelRetrievalService(rate_limiter=limiter)

    asyncio.run(svc.answer_qa("tenant-alpha", "Finance Officer", "query 1", "c1"))
    asyncio.run(svc.answer_qa("tenant-alpha", "Finance Officer", "query 2", "c1"))

    with pytest.raises(HTTPException) as exc_info:
        asyncio.run(svc.answer_qa("tenant-alpha", "Finance Officer", "query 3", "c1"))
    assert exc_info.value.status_code == 429


def test_primary_provider_failure_triggers_graceful_fallback() -> None:
    class BrokenPrimaryModel(ModelProvider):
        @property
        def model_name(self) -> str:
            return "broken-primary"

        async def generate(self, prompt: str, evidence: list[EvidenceItem]) -> tuple[str, int]:
            raise RuntimeError("Upstream provider 503")

    svc = ModelRetrievalService(primary_model=BrokenPrimaryModel(), max_retries=1)
    res = asyncio.run(
        svc.explain_anomaly(
            "tenant-alpha",
            "Finance Officer",
            "ADJ-2026-091",
            "SKU-1042 -4 units",
            "c-fallback",
        )
    )
    assert res.fallback_triggered is True
    assert res.model_used == "enterprisex-fallback-rule-v1"
    assert res.disclaimer == DECISION_SUPPORT_DISCLAIMER
    assert svc.metrics["fallback_count"] == 1
