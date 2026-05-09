"""Webhooks router — manage captured webhooks per endpoint."""

import urllib.parse

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import delete, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from ..models import Endpoint, Webhook
from ..schemas import (
    ReplayRequest,
    ReplayResponse,
    WebhookExportResponse,
    WebhookListResponse,
    WebhookResponse,
)
from ..services.replay import build_replay_headers, forward_webhook

router = APIRouter(prefix="/webhooks", tags=["Webhooks"])


def webhook_to_response(webhook: Webhook) -> WebhookResponse:
    """Convert Webhook model to response schema."""
    return WebhookResponse(
        id=webhook.id,
        endpoint_id=webhook.endpoint_id,
        method=webhook.method,
        headers=webhook.headers or {},
        query_params=webhook.query_params or {},
        body=webhook.body,
        body_binary=webhook.body_binary,
        content_type=webhook.content_type,
        size_bytes=webhook.size_bytes,
        ip_address=webhook.ip_address,
        received_at=webhook.received_at,
        replay_count=webhook.replay_count,
        last_replayed_at=webhook.last_replayed_at,
    )


@router.get("/endpoints/{endpoint_id}/webhooks", response_model=WebhookListResponse)
async def list_webhooks(
    endpoint_id: str,
    session: AsyncSession = Depends(get_db),
    page: int = Query(1, ge=1),
    page_size: int = Query(50, ge=1, le=100),
    method: str | None = Query(None, description="Filter by HTTP method"),
    content_type: str | None = Query(None, description="Filter by content type"),
):
    """List webhooks for a specific endpoint with pagination and filtering."""
    # Verify endpoint exists
    result = await session.execute(
        select(Endpoint).where(Endpoint.id == endpoint_id)
    )
    if not result.scalar_one_or_none():
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Endpoint not found",
        )

    # Build query
    query = select(Webhook).where(Webhook.endpoint_id == endpoint_id)

    if method:
        query = query.where(Webhook.method == method.upper())
    if content_type:
        query = query.where(Webhook.content_type.contains(content_type))

    # Get total count
    count_query = select(func.count(Webhook.id)).where(Webhook.endpoint_id == endpoint_id)
    if method:
        count_query = count_query.where(Webhook.method == method.upper())
    result = await session.execute(count_query)
    total = result.scalar() or 0

    # Get paginated results
    offset = (page - 1) * page_size
    query = query.order_by(Webhook.received_at.desc()).offset(offset).limit(page_size)
    result = await session.execute(query)
    webhooks = result.scalars().all()

    return WebhookListResponse(
        webhooks=[webhook_to_response(w) for w in webhooks],
        total=total,
        page=page,
        page_size=page_size,
    )


@router.get("/endpoints/{endpoint_id}/webhooks/{webhook_id}", response_model=WebhookResponse)
async def get_webhook(
    endpoint_id: str,
    webhook_id: str,
    session: AsyncSession = Depends(get_db),
):
    """Get a specific webhook by ID."""
    result = await session.execute(
        select(Webhook).where(
            Webhook.id == webhook_id,
            Webhook.endpoint_id == endpoint_id,
        )
    )
    webhook = result.scalar_one_or_none()

    if not webhook:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Webhook not found",
        )

    return webhook_to_response(webhook)


@router.delete("/endpoints/{endpoint_id}/webhooks/{webhook_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_webhook(
    endpoint_id: str,
    webhook_id: str,
    session: AsyncSession = Depends(get_db),
):
    """Delete a specific webhook."""
    result = await session.execute(
        select(Webhook).where(
            Webhook.id == webhook_id,
            Webhook.endpoint_id == endpoint_id,
        )
    )
    webhook = result.scalar_one_or_none()

    if not webhook:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Webhook not found",
        )

    await session.delete(webhook)
    await session.flush()

    return None


@router.delete("/endpoints/{endpoint_id}/webhooks", status_code=status.HTTP_204_NO_CONTENT)
async def bulk_delete_webhooks(
    endpoint_id: str,
    session: AsyncSession = Depends(get_db),
    webhook_ids: str | None = Query(None, description="Comma-separated webhook IDs to delete"),
):
    """Bulk delete webhooks for an endpoint."""
    # Verify endpoint exists
    result = await session.execute(
        select(Endpoint).where(Endpoint.id == endpoint_id)
    )
    if not result.scalar_one_or_none():
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Endpoint not found",
        )

    if webhook_ids:
        # Delete specific webhooks
        ids = [id.strip() for id in webhook_ids.split(",")]
        await session.execute(
            delete(Webhook).where(
                Webhook.endpoint_id == endpoint_id,
                Webhook.id.in_(ids),
            )
        )
    else:
        # Delete all webhooks for this endpoint
        await session.execute(
            delete(Webhook).where(Webhook.endpoint_id == endpoint_id)
        )

    await session.flush()
    return None


@router.post("/{webhook_id}/replay", response_model=ReplayResponse)
async def replay_webhook(
    webhook_id: str,
    data: ReplayRequest,
    session: AsyncSession = Depends(get_db),
):
    """Replay a webhook to a target URL."""
    result = await session.execute(
        select(Webhook).where(Webhook.id == webhook_id)
    )
    webhook = result.scalar_one_or_none()

    if not webhook:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Webhook not found",
        )

    # Build headers for replay
    headers = build_replay_headers(webhook.headers or {}, data.headers)

    # Forward the webhook
    response = await forward_webhook(
        method=webhook.method,
        url=data.target_url,
        headers=headers,
        body=webhook.body,
    )

    # Update replay statistics
    if response.success:
        from datetime import datetime, timezone

        webhook.replay_count += 1
        webhook.last_replayed_at = datetime.now(timezone.utc)
        await session.flush()

    return response


@router.get("/{webhook_id}/export", response_model=WebhookExportResponse)
async def export_webhook_as_curl(
    webhook_id: str,
    session: AsyncSession = Depends(get_db),
    target_url: str | None = Query(None, description="Override target URL for export"),
):
    """Export a webhook as a curl command."""
    result = await session.execute(
        select(Webhook).where(Webhook.id == webhook_id)
    )
    webhook = result.scalar_one_or_none()

    if not webhook:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Webhook not found",
        )

    # Determine target URL
    url = target_url or webhook.endpoint.replay_target_url
    if not url:
        url = "http://localhost:8000/replace/with/your/target/url"

    # Build curl command
    curl_parts = ["curl", "-X", webhook.method]

    # Add headers
    headers = webhook.headers or {}
    for key, value in headers.items():
        # Escape single quotes in header values
        escaped_value = str(value).replace("'", "'\\''")
        curl_parts.append("-H")
        curl_parts.append(f"'{key}: {escaped_value}'")

    # Add body if present
    if webhook.body:
        # Escape single quotes and backslashes in body
        escaped_body = webhook.body.replace("'", "'\\''").replace("\\", "\\\\")
        curl_parts.append("-d")
        curl_parts.append(f"'{escaped_body}'")

    # Add URL
    curl_parts.append(f"'{url}'")

    curl_command = " ".join(curl_parts)

    return WebhookExportResponse(curl_command=curl_command)


@router.post("/verify", response_model=dict)
async def verify_hmac_signature(
    payload: str,
    signature: str,
    secret: str,
):
    """
    Verify HMAC signature of a webhook payload.

    This endpoint allows verifying webhook signatures from services like
    GitHub, Stripe, etc. that use HMAC for payload signing.

    Returns:
        dict with 'valid' boolean and 'algorithm' string
    """
    import hmac
    import hashlib

    # Try SHA256 first (most common)
    expected_sig = "sha256=" + hmac.new(
        secret.encode("utf-8"),
        payload.encode("utf-8"),
        hashlib.sha256,
    ).hexdigest()

    if hmac.compare_digest(expected_sig, signature):
        return {"valid": True, "algorithm": "sha256"}

    # Try SHA1 (GitHub uses this)
    expected_sig_sha1 = "sha1=" + hmac.new(
        secret.encode("utf-8"),
        payload.encode("utf-8"),
        hashlib.sha1,
    ).hexdigest()

    if hmac.compare_digest(expected_sig_sha1, signature):
        return {"valid": True, "algorithm": "sha1"}

    # Try SHA512
    expected_sig_sha512 = "sha512=" + hmac.new(
        secret.encode("utf-8"),
        payload.encode("utf-8"),
        hashlib.sha512,
    ).hexdigest()

    if hmac.compare_digest(expected_sig_sha512, signature):
        return {"valid": True, "algorithm": "sha512"}

    return {"valid": False, "algorithm": "unknown"}