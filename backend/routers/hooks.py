"""Hooks router — webhook ingestion endpoint that captures incoming requests."""

import logging
import time
from datetime import datetime, timezone
from typing import Any

from fastapi import APIRouter, Request, Response
from sqlalchemy import select

from ..config import get_settings
from ..database import get_db
from ..models import Endpoint, Webhook

router = APIRouter(tags=["Hooks"])

# Simple in-memory rate limiting
rate_limit_data: dict[str, tuple[int, float]] = {}
RATE_WINDOW = 60.0  # 1 minute window

settings = get_settings()

logger = logging.getLogger(__name__)


def check_rate_limit(client_ip: str) -> bool:
    """
    Check if client IP is within rate limit.

    Returns True if request is allowed, False if rate limited.
    """
    now = time.time()

    if client_ip in rate_limit_data:
        count, window_start = rate_limit_data[client_ip]

        # Check if we're in the same window
        if now - window_start < RATE_WINDOW:
            if count >= settings.RATE_LIMIT:
                return False
            # Increment count
            rate_limit_data[client_ip] = (count + 1, window_start)
        else:
            # New window
            rate_limit_data[client_ip] = (1, now)
    else:
        # First request from this IP
        rate_limit_data[client_ip] = (1, now)

    return True


async def capture_webhook(
    slug: str,
    method: str,
    headers: dict[str, Any],
    query_params: dict[str, Any],
    body: str | None,
    content_type: str | None,
    size_bytes: int,
    ip_address: str,
    session,
) -> Webhook | None:
    """Store captured webhook in database."""
    # Find endpoint by slug
    result = await session.execute(
        select(Endpoint).where(Endpoint.slug == slug)
    )
    endpoint = result.scalar_one_or_none()

    if not endpoint:
        return None

    # Check expiration
    now = datetime.now(timezone.utc)
    if endpoint.expires_at and endpoint.expires_at < now:
        return None

    # Create webhook record
    webhook = Webhook(
        endpoint_id=endpoint.id,
        method=method.upper(),
        headers=headers,
        query_params=query_params,
        body=body,
        content_type=content_type,
        size_bytes=size_bytes,
        ip_address=ip_address,
    )

    session.add(webhook)
    await session.flush()
    await session.refresh(webhook)

    # Optionally cleanup old webhooks for this endpoint
    # This is done asynchronously to not block the response
    await perform_retention_check(endpoint, session)

    return webhook


async def perform_retention_check(endpoint: Endpoint, session) -> None:
    """Check if retention limits are exceeded and perform cleanup if needed."""
    from ..services.retention import cleanup_old_webhooks

    try:
        await cleanup_old_webhooks(session)
    except Exception as e:
        logger.error(f"Retention cleanup error: {e}")


# HTTP method handlers for /hooks/{slug}
# These accept any HTTP method and capture the full request


@router.api_route("/hooks/{slug}", methods=["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"])
async def ingest_webhook(
    slug: str,
    request: Request,
):
    """
    Ingest incoming webhook at /hooks/{slug}.

    Accepts any HTTP method, stores the complete request,
    and returns 200 OK immediately.
    """
    # Check rate limit
    client_ip = request.client.host if request.client else "unknown"
    if not check_rate_limit(client_ip):
        return Response(
            content='{"error": "Rate limit exceeded"}',
            status_code=429,
            media_type="application/json",
        )

    # Read body
    body = None
    size_bytes = 0
    try:
        body_bytes = await request.body()
        size_bytes = len(body_bytes)

        # Check payload size limit
        if size_bytes > settings.MAX_PAYLOAD_SIZE:
            return Response(
                content='{"error": "Payload too large"}',
                status_code=413,
                media_type="application/json",
            )

        if body_bytes:
            body = body_bytes.decode("utf-8", errors="replace")
    except Exception as e:
        logger.warning(f"Error reading request body: {e}")

    # Extract headers (normalize to plain dict)
    headers = {}
    for key, value in request.headers.items():
        headers[key] = value

    # Query params
    query_params = dict(request.query_params)

    # Content type
    content_type = request.headers.get("content-type")

    # Store webhook
    # We need to use a separate db session for this
    from sqlalchemy.ext.asyncio import async_sessionmaker

    from ..database import async_session_maker

    async with async_session_maker() as session:
        webhook = await capture_webhook(
            slug=slug,
            method=request.method,
            headers=headers,
            query_params=query_params,
            body=body,
            content_type=content_type,
            size_bytes=size_bytes,
            ip_address=client_ip,
            session=session,
        )

        if webhook is None:
            return Response(
                content='{"error": "Endpoint not found"}',
                status_code=404,
                media_type="application/json",
            )

        await session.commit()

    # Return 200 OK immediately
    return Response(
        content='{"status": "received", "id": "' + webhook.id + '"}',
        status_code=200,
        media_type="application/json",
    )