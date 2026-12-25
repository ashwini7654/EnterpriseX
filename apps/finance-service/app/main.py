from fastapi import FastAPI
from app.core.config import settings
from app.finance.routes import router as finance_router
from app.pipeline.routes import router as pipeline_router

app = FastAPI(
    title="EnterpriseX Finance & AI Data Pipeline Service",
    version="0.1.0",
)

app.include_router(finance_router)
app.include_router(pipeline_router)


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok", "service": settings.service_name}


@app.get("/ready")
def ready() -> dict[str, str]:
    return {
        "status": "ready",
        "service": settings.service_name,
        "environment": settings.environment,
    }
