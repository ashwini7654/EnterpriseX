import time
from dataclasses import dataclass, field
from typing import Any, Callable
from app.pipeline.chunker import DocumentChunk, chunk_document
from app.pipeline.ingest import NormalizedDocument, ingest_records


class TransientThrottleError(RuntimeError):
    """Simulated upstream throttling error for retry testing."""


@dataclass
class PipelineRunMetrics:
    run_id: str
    processed: int = 0
    skipped: int = 0
    failed: int = 0
    chunks_created: int = 0
    retries_executed: int = 0
    duration_ms: float = 0.0
    errors: list[str] = field(default_factory=list)


class KnowledgePipelineRunner:
    def __init__(self) -> None:
        self._seen_hashes: dict[str, str] = {}
        self._stored_chunks: list[DocumentChunk] = []
        self._last_run: PipelineRunMetrics | None = None

    @property
    def last_run(self) -> PipelineRunMetrics | None:
        return self._last_run

    @property
    def stored_chunks(self) -> list[DocumentChunk]:
        return list(self._stored_chunks)

    def run_batch(
        self,
        raw_records: list[dict[str, Any]],
        max_retries: int = 2,
        base_backoff_sec: float = 0.01,
        process_hook: Callable[[NormalizedDocument], None] | None = None,
    ) -> PipelineRunMetrics:
        start = time.perf_counter()
        metrics = PipelineRunMetrics(run_id=f"run-{int(time.time() * 1000)}")

        ingested = ingest_records(raw_records)
        metrics.failed += ingested.malformed_count
        metrics.errors.extend(ingested.malformed_errors)

        for doc in ingested.valid_documents:
            doc_key = f"{doc.tenant_id}::{doc.source_type}::{doc.source_id}"
            chunks = chunk_document(doc)
            new_hash = chunks[0].content_hash if chunks else ""

            if self._seen_hashes.get(doc_key) == new_hash:
                metrics.skipped += 1
                continue

            attempt = 0
            succeeded = False
            while attempt <= max_retries:
                try:
                    if process_hook is not None:
                        process_hook(doc)
                    # Replace any old chunks for this doc_key idempotently
                    prefix = f"{doc.tenant_id}:{doc.source_type}:{doc.source_id}:"
                    self._stored_chunks = [
                        c for c in self._stored_chunks if not c.chunk_id.startswith(prefix)
                    ]
                    self._stored_chunks.extend(chunks)
                    self._seen_hashes[doc_key] = new_hash
                    metrics.processed += 1
                    metrics.chunks_created += len(chunks)
                    succeeded = True
                    break
                except TransientThrottleError:
                    attempt += 1
                    if attempt <= max_retries:
                        metrics.retries_executed += 1
                        time.sleep(base_backoff_sec * (2 ** (attempt - 1)))
                except Exception as exc:  # noqa: BLE001
                    metrics.failed += 1
                    metrics.errors.append(f"{doc.source_ref}: {exc}")
                    break

            if not succeeded and attempt > max_retries:
                metrics.failed += 1
                metrics.errors.append(f"{doc.source_ref}: exhausted retries after throttling")

        metrics.duration_ms = round((time.perf_counter() - start) * 1000, 2)
        self._last_run = metrics
        return metrics


pipeline_runner = KnowledgePipelineRunner()
