from fastapi import APIRouter
from app.retrieval.schemas import (
    AnomalyExplainRequest,
    RetrievalClassifyRequest,
    RetrievalQaRequest,
    RetrievalResponse,
)
from app.retrieval.service import retrieval_service

router = APIRouter(prefix="/api/v1/retrieval", tags=["retrieval"])


@router.post("/qa", response_model=RetrievalResponse)
async def retrieval_qa(payload: RetrievalQaRequest) -> RetrievalResponse:
    return await retrieval_service.answer_qa(
        payload.tenant_id, payload.role, payload.query, payload.client_id
    )


@router.post("/classify", response_model=RetrievalResponse)
async def retrieval_classify(payload: RetrievalClassifyRequest) -> RetrievalResponse:
    return await retrieval_service.classify(
        payload.tenant_id, payload.role, payload.text, payload.client_id
    )


@router.post("/anomaly-explain", response_model=RetrievalResponse)
async def retrieval_anomaly_explain(payload: AnomalyExplainRequest) -> RetrievalResponse:
    return await retrieval_service.explain_anomaly(
        payload.tenant_id,
        payload.role,
        payload.reference_id,
        payload.metric_summary,
        payload.client_id,
    )


@router.get("/metrics")
def get_retrieval_metrics() -> dict[str, object]:
    return {"success": True, "data": retrieval_service.metrics}
