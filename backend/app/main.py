from __future__ import annotations

from fastapi import FastAPI, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

import app.models  # noqa: F401 - ensure all models register with SQLAlchemy Base
from app.accounts.router import router as accounts_router
from app.admin.router import router as admin_router
from app.ai.router import router as ai_router
from app.auth.router import router as auth_router
from app.catalog.router import router as catalog_router
from app.core.config import get_settings
from app.core.database import check_db_ready
from app.documents.router import router as documents_router
from app.farms.router import router as farms_router
from app.fpo.router import router as fpo_router
from app.matching.router import router as matching_router
from app.messages.router import router as messages_router
from app.moderation.router import router as moderation_router
from app.orders.router import router as orders_router
from app.quotes.router import router as quotes_router
from app.rfq.router import router as rfq_router
from app.trade.router import router as trade_router


def create_app() -> FastAPI:
    settings = get_settings()

    app = FastAPI(
        title=settings.APP_NAME,
        version=settings.APP_VERSION,
        description=(
            "Farmer-to-World agricultural B2B marketplace API (working title). "
            "Facilitator model only: no escrow, no payment custody, no fake certificates."
        ),
        docs_url="/docs" if settings.APP_ENV != "production" else None,
        redoc_url="/redoc" if settings.APP_ENV != "production" else None,
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origin_list,
        allow_credentials=True,
        allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=["Authorization", "Content-Type", "X-Idempotency-Key"],
    )

    @app.middleware("http")
    async def security_headers_middleware(request: Request, call_next):
        response = await call_next(request)
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
        return response

    @app.get("/health", tags=["system"])
    def health():
        return {
            "status": "ok",
            "service": "farmer-to-world-api",
            "version": settings.APP_VERSION,
        }

    @app.get("/ready", tags=["system"])
    def ready():
        ok, detail = check_db_ready()
        if not ok:
            return JSONResponse(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                content={
                    "status": "not_ready",
                    "database": "error",
                    "reason": detail,
                },
            )
        return {
            "status": "ready",
            "database": "ok",
            "dialect": detail,
            "env": settings.APP_ENV,
        }

    app.include_router(auth_router)
    app.include_router(accounts_router)
    app.include_router(catalog_router)
    app.include_router(farms_router)
    app.include_router(fpo_router)
    app.include_router(rfq_router)
    app.include_router(matching_router)
    app.include_router(quotes_router)
    app.include_router(orders_router)
    app.include_router(messages_router)
    app.include_router(moderation_router)
    app.include_router(documents_router)
    app.include_router(admin_router)
    app.include_router(trade_router)
    app.include_router(ai_router)

    return app


app = create_app()
