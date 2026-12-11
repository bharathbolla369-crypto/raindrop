"""Application configuration loaded from environment variables."""

from functools import lru_cache
import os
from pathlib import Path
from typing import List

from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")


class Settings:
    """Centralized configuration for RainDrop backend."""

    APP_NAME: str = os.getenv("APP_NAME", "RainDrop Smart RWH API")
    ENVIRONMENT: str = os.getenv("ENVIRONMENT", "development")
    HOST: str = os.getenv("HOST", "0.0.0.0")
    PORT: int = int(os.getenv("PORT", "8000"))

    JWT_SECRET: str = os.getenv("JWT_SECRET", "raindrop-dev-jwt-secret-please-change-2026")
    JWT_ALGORITHM: str = os.getenv("JWT_ALGORITHM", "HS256")
    JWT_EXPIRE_MINUTES: int = int(os.getenv("JWT_EXPIRE_MINUTES", "720"))

    DATABASE_PATH: str = os.getenv("DATABASE_PATH", str(BASE_DIR / "raindrop.db"))
    SUPABASE_URL: str = os.getenv("SUPABASE_URL", "").strip()
    SUPABASE_SERVICE_KEY: str = os.getenv("SUPABASE_SERVICE_KEY", "").strip()

    IOT_API_KEY: str = os.getenv("IOT_API_KEY", "raindrop-esp32-dev-key-2026")
    SENSOR_OFFLINE_TIMEOUT_SECONDS: int = int(os.getenv("SENSOR_OFFLINE_TIMEOUT_SECONDS", "45"))

    @property
    def cors_origins(self) -> List[str]:
        raw = os.getenv(
            "CORS_ORIGINS",
            "http://localhost:5173,http://127.0.0.1:5173,http://localhost:3000,http://127.0.0.1:3000",
        )
        return [o.strip() for o in raw.split(",") if o.strip()]

    @property
    def supabase_enabled(self) -> bool:
        return bool(self.SUPABASE_URL and self.SUPABASE_SERVICE_KEY)


@lru_cache
def get_settings() -> Settings:
    return Settings()
