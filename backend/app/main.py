"""RainDrop Smart Rainwater Harvesting & Water Management System — FastAPI Entrypoint."""

from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .config import get_settings
from .database import init_db
from .seed import seed_initial_data
from .routers import (
    ai_router,
    alerts_router,
    auth_router,
    calculator_router,
    dashboard_router,
    reports_router,
    sensors_router,
    settings_router,
)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    init_db()
    seed_initial_data()
    yield


def create_app() -> FastAPI:
    settings = get_settings()
    app = FastAPI(
        title=settings.APP_NAME,
        description="Smart Rainwater Harvesting, IoT Telemetry, AI Forecasting, and Water Conservation API.",
        version="1.0.0",
        lifespan=lifespan,
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    app.include_router(auth_router.router)
    app.include_router(dashboard_router.router)
    app.include_router(sensors_router.router)
    app.include_router(calculator_router.router)
    app.include_router(ai_router.router)
    app.include_router(alerts_router.router)
    app.include_router(reports_router.router)
    app.include_router(settings_router.router)

    @app.get("/health", tags=["Health"])
    def health_check():
        return {
            "status": "healthy",
            "service": settings.APP_NAME,
            "database": "supabase+sqlite" if settings.supabase_enabled else "sqlite",
        }

    return app


app = create_app()
