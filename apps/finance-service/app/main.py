from fastapi import FastAPI
from app.core.config import settings
from app.finance.routes import router as finance_router
from app.pipeline.routes import router as pipeline_router
from app.analytics.routes import router as analytics_router
from app.retrieval.routes import router as retrieval_router

app = FastAPI(
    title="EnterpriseX Finance, Analytics & Retrieval Service",
    version="0.2.0",
)

app.include_router(finance_router)
app.include_router(pipeline_router)
app.include_router(analytics_router)
app.include_router(retrieval_router)


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok", "service": settings.service_name}


@app.get("/ready")
def ready() -> dict[str, object]:
    return {
        "status": "ready",
        "service": settings.service_name,
        "environment": settings.environment,
        "modules": ["finance", "pipeline", "analytics", "retrieval"],
    }
