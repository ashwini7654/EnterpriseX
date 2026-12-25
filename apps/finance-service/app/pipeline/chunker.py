import hashlib
from dataclasses import dataclass
from app.pipeline.ingest import NormalizedDocument


@dataclass(frozen=True)
class DocumentChunk:
    chunk_id: str
    tenant_id: str
    source_ref: str
    allowed_roles: tuple[str, ...]
    content_hash: str
    chunk_index: int
    text: str


def compute_content_hash(text: str) -> str:
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


def chunk_document(
    doc: NormalizedDocument, max_chars: int = 350
) -> list[DocumentChunk]:
    content_hash = compute_content_hash(doc.content)
    text = doc.content
    if len(text) <= max_chars:
        slices = [text]
    else:
        slices = [text[i : i + max_chars] for i in range(0, len(text), max_chars)]

    return [
        DocumentChunk(
            chunk_id=f"{doc.tenant_id}:{doc.source_type}:{doc.source_id}:{idx}",
            tenant_id=doc.tenant_id,
            source_ref=doc.source_ref,
            allowed_roles=tuple(doc.allowed_roles),
            content_hash=content_hash,
            chunk_index=idx,
            text=slice_text,
        )
        for idx, slice_text in enumerate(slices)
    ]
