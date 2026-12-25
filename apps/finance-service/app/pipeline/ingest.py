from dataclasses import dataclass
from typing import Any


@dataclass(frozen=True)
class NormalizedDocument:
    tenant_id: str
    source_type: str
    source_id: str
    source_ref: str
    title: str
    content: str
    allowed_roles: list[str]


@dataclass(frozen=True)
class IngestResult:
    valid_documents: list[NormalizedDocument]
    malformed_count: int
    malformed_errors: list[str]


def ingest_records(raw_records: list[dict[str, Any]]) -> IngestResult:
    valid: list[NormalizedDocument] = []
    errors: list[str] = []

    for idx, rec in enumerate(raw_records):
        if not isinstance(rec, dict):
            errors.append(f"Record {idx}: expected dict")
            continue

        tenant_id = str(rec.get("tenant_id", "")).strip()
        source_type = str(rec.get("source_type", "")).strip()
        source_id = str(rec.get("source_id", "")).strip()
        source_ref = str(rec.get("source_ref", "")).strip()
        title = str(rec.get("title", "")).strip()
        content = " ".join(str(rec.get("content", "")).split())
        roles = rec.get("allowed_roles")

        if not tenant_id or not source_type or not source_id or not source_ref:
            errors.append(f"Record {idx}: missing required identifier fields")
            continue
        if not content:
            errors.append(f"Record {idx} ({source_ref}): empty content")
            continue
        if not isinstance(roles, list) or not roles:
            roles = ["ERP Administrator"]

        valid.append(
            NormalizedDocument(
                tenant_id=tenant_id,
                source_type=source_type,
                source_id=source_id,
                source_ref=source_ref,
                title=title or source_ref,
                content=content,
                allowed_roles=[str(r).strip() for r in roles if str(r).strip()],
            )
        )

    return IngestResult(
        valid_documents=valid,
        malformed_count=len(errors),
        malformed_errors=errors,
    )
