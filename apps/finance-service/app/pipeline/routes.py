import json
from dataclasses import asdict
from pathlib import Path
from typing import Any
from fastapi import APIRouter
from pydantic import BaseModel, Field
from app.pipeline.runner import pipeline_runner

router = APIRouter(prefix="/api/v1/pipeline", tags=["pipeline"])


class PipelineRunRequest(BaseModel):
    records: list[dict[str, Any]] | None = Field(default=None)


@router.post("/run")
def run_pipeline(payload: PipelineRunRequest | None = None) -> dict[str, object]:
    if payload and payload.records is not None:
        records = payload.records
    else:
        data_file = Path(__file__).resolve().parents[2] / "data" / "v1" / "erp_knowledge.json"
        records = json.loads(data_file.read_text(encoding="utf-8"))

    metrics = pipeline_runner.run_batch(records)
    return {"success": True, "data": asdict(metrics)}


@router.get("/status")
def get_pipeline_status() -> dict[str, object]:
    last = pipeline_runner.last_run
    return {
        "success": True,
        "data": {
            "total_chunks_indexed": len(pipeline_runner.stored_chunks),
            "last_run": asdict(last) if last else None,
        },
    }
