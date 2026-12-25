from pydantic import BaseModel, Field

DECISION_SUPPORT_DISCLAIMER = (
    "Decision support only — generated output is not a verified system-of-record fact. "
    "Verify against source ERP ledger and approval records before acting."
)


class EvidenceItem(BaseModel):
    source_ref: str
    snippet: str
    score: float = Field(ge=0.0, le=1.0)


class RetrievalQaRequest(BaseModel):
    tenant_id: str = Field(min_length=2)
    role: str = Field(min_length=2)
    query: str = Field(min_length=2, max_length=2000)
    client_id: str = Field(default="default-client")


class RetrievalClassifyRequest(BaseModel):
    tenant_id: str = Field(min_length=2)
    role: str = Field(min_length=2)
    text: str = Field(min_length=2, max_length=2000)
    client_id: str = Field(default="default-client")


class AnomalyExplainRequest(BaseModel):
    tenant_id: str = Field(min_length=2)
    role: str = Field(min_length=2)
    reference_id: str = Field(min_length=2)
    metric_summary: str = Field(min_length=2, max_length=2000)
    client_id: str = Field(default="default-client")


class RetrievalResponse(BaseModel):
    answer: str
    evidence: list[EvidenceItem]
    confidence: float = Field(ge=0.0, le=1.0)
    model_used: str
    fallback_triggered: bool
    latency_ms: float
    disclaimer: str = DECISION_SUPPORT_DISCLAIMER
