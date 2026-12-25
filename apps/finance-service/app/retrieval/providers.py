import os
from abc import ABC, abstractmethod
from dataclasses import dataclass
import httpx
from app.retrieval.schemas import EvidenceItem


@dataclass(frozen=True)
class IndexedKnowledgeChunk:
    tenant_id: str
    allowed_roles: tuple[str, ...]
    source_ref: str
    text: str


DEFAULT_KNOWLEDGE_CORPUS: list[IndexedKnowledgeChunk] = [
    IndexedKnowledgeChunk(
        tenant_id="tenant-alpha",
        allowed_roles=("Finance Officer", "Procurement Officer", "ERP Administrator"),
        source_ref="PO-2026-0841",
        text="Purchase Order PO-2026-0841 for Apex Precision Components totals $29,800.00 and is pending Finance Officer approval.",
    ),
    IndexedKnowledgeChunk(
        tenant_id="tenant-alpha",
        allowed_roles=("Warehouse Operator", "Finance Officer", "ERP Administrator"),
        source_ref="ADJ-2026-091",
        text="Stock adjustment ADJ-2026-091 in WH-NYC-01 recorded -4 units of SKU-1042 (-$580.00 valuation impact).",
    ),
    IndexedKnowledgeChunk(
        tenant_id="tenant-beta",
        allowed_roles=("Finance Officer", "ERP Administrator"),
        source_ref="PO-2026-0999",
        text="Confidential Beta tenant PO-2026-0999 totals $99,000.00.",
    ),
]


class RetrieverProvider(ABC):
    @abstractmethod
    async def retrieve(self, tenant_id: str, role: str, query: str, top_k: int = 3) -> list[EvidenceItem]:
        """Retrieve authorized evidence items filtered by tenant_id and role."""


class MockRetrieverProvider(RetrieverProvider):
    def __init__(self, corpus: list[IndexedKnowledgeChunk] | None = None) -> None:
        self._corpus = corpus if corpus is not None else DEFAULT_KNOWLEDGE_CORPUS

    async def retrieve(self, tenant_id: str, role: str, query: str, top_k: int = 3) -> list[EvidenceItem]:
        q_tokens = set(query.lower().split())
        scored: list[EvidenceItem] = []

        for chunk in self._corpus:
            if chunk.tenant_id != tenant_id:
                continue
            if role not in chunk.allowed_roles:
                continue
            c_tokens = set(chunk.text.lower().split())
            overlap = len(q_tokens & c_tokens)
            score = round(min(1.0, 0.45 + 0.1 * overlap), 2)
            scored.append(
                EvidenceItem(
                    source_ref=chunk.source_ref,
                    snippet=chunk.text,
                    score=score,
                )
            )

        scored.sort(key=lambda e: e.score, reverse=True)
        return scored[:top_k]


class ModelProvider(ABC):
    @property
    @abstractmethod
    def model_name(self) -> str: ...

    @abstractmethod
    async def generate(self, prompt: str, evidence: list[EvidenceItem]) -> tuple[str, int]:
        """Return (generated_text, token_estimate)."""


class MockModelProvider(ModelProvider):
    def __init__(self, name: str = "enterprisex-mock-v1") -> None:
        self._name = name

    @property
    def model_name(self) -> str:
        return self._name

    async def generate(self, prompt: str, evidence: list[EvidenceItem]) -> tuple[str, int]:
        refs = ", ".join(e.source_ref for e in evidence) if evidence else "no matching records"
        text = f"Grounded summary ({refs}): {evidence[0].snippet}" if evidence else f"No authorized evidence found for: {prompt[:80]}"
        token_est = max(12, len(prompt.split()) + len(text.split()))
        return text, token_est


class OpenAiCompatibleModelProvider(ModelProvider):
    def __init__(self) -> None:
        self.base_url = os.getenv("LLM_BASE_URL", "https://api.openai.com/v1")
        self.api_key = os.getenv("LLM_API_KEY", "")
        self._name = os.getenv("LLM_MODEL", "gpt-4o-mini")

    @property
    def model_name(self) -> str:
        return self._name

    async def generate(self, prompt: str, evidence: list[EvidenceItem]) -> tuple[str, int]:
        if not self.api_key:
            raise RuntimeError("LLM_API_KEY not configured")
        async with httpx.AsyncClient(timeout=8.0) as client:
            resp = await client.post(
                f"{self.base_url}/chat/completions",
                headers={"Authorization": f"Bearer {self.api_key}"},
                json={
                    "model": self._name,
                    "messages": [{"role": "user", "content": prompt}],
                },
            )
            resp.raise_for_status()
            data = resp.json()
            content = data["choices"][0]["message"]["content"]
            tokens = int(data.get("usage", {}).get("total_tokens", 50))
            return content, tokens
