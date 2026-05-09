"""WebhookCatch Backend — FastAPI Application Entry Point."""

import asyncio
import logging
from contextlib import asynccontextmanager
from typing import AsyncGenerator

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .config import get_settings
from .database import close_db, init_db
from .routers import endpoints, hooks, webhooks
from .schemas import HealthResponse

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s - %(name)s - %(levelname)s - %(message)s",
)
logger = logging.getLogger(__name__)

settings = get_settings()


# Retention cleanup task
retention_task: asyncio.Task | None = None


async def retention_cleanup_task() -> None:
    """Background task to periodically cleanup old webhooks."""
    from .database import async_session_maker
    from .services.retention import cleanup_expired_endpoints, cleanup_old_webhooks

    while True:
        try:
            await asyncio.sleep(settings.RETENTION_CHECK_INTERVAL)
            async with async_session_maker() as session:
                deleted_webhooks = await cleanup_old_webhooks(session)
                deleted_endpoints = await cleanup_expired_endpoints(session)
                if deleted_webhooks > 0 or deleted_endpoints > 0:
                    logger.info(
                        f"Retention cleanup: {deleted_webhooks} webhooks, "
                        f"{deleted_endpoints} endpoints removed"
                    )
        except Exception as e:
            logger.error(f"Retention cleanup error: {e}")


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncGenerator[None, None]:
    """Application lifespan manager."""
    global retention_task

    # Startup
    logger.info("Starting WebhookCatch backend...")
    await init_db()
    logger.info("Database initialized")

    # Start background retention cleanup task
    retention_task = asyncio.create_task(retention_cleanup_task())
    logger.info("Retention cleanup task started")

    yield

    # Shutdown
    logger.info("Shutting down WebhookCatch backend...")
    if retention_task:
        retention_task.cancel()
        try:
            await retention_task
        except asyncio.CancelledError:
            pass
    await close_db()
    logger.info("Database connections closed")


# Create FastAPI app
app = FastAPI(
    title="WebhookCatch API",
    description="Self-hosted webhook debugging service — capture, inspect, and replay webhooks",
    version="1.0.0",
    lifespan=lifespan,
)

# Configure CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# Include routers
app.include_router(endpoints.router, prefix=settings.API_PREFIX)
app.include_router(webhooks.router, prefix=settings.API_PREFIX)
app.include_router(hooks.router)  # No prefix — hooks are at /hooks/{slug}


# Health check endpoint
@app.get("/health", response_model=HealthResponse, tags=["Health"])
async def health_check() -> HealthResponse:
    """Health check endpoint."""
    return HealthResponse(status="ok", version="1.0.0")


# Root endpoint
@app.get("/", tags=["Root"])
async def root():
    """Root endpoint — API info."""
    return {
        "name": "WebhookCatch API",
        "version": "1.0.0",
        "docs": "/docs",
        "health": "/health",
    }


# Run with uvicorn
if __name__ == "__main__":
    import uvicorn

    uvicorn.run(
        "backend.main:app",
        host="0.0.0.0",
        port=8000,
        reload=True,
    )