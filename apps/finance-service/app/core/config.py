import os
from dataclasses import dataclass


@dataclass(frozen=True)
class Settings:
    service_name: str = "enterprisex-finance-service"
    environment: str = os.getenv("NODE_ENV", "development")
    port: int = int(os.getenv("FINANCE_SERVICE_PORT", "8001"))


settings = Settings()
