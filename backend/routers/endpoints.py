"""Endpoints router — CRUD operations for webhook capture endpoints."""

import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from ..config import get_settings
from ..database import get_db
from ..models import Endpoint
from ..schemas import (
    EndpointCreate,
    EndpointListResponse,
    EndpointResponse,
    EndpointUpdate,
)

router = APIRouter(prefix="/endpoints", tags=["Endpoints"])


def endpoint_to_response(endpoint: Endpoint, webhook_count: int = 0) -> EndpointResponse:
    """Convert Endpoint model to response schema."""
    return EndpointResponse(
        id=endpoint.id,
        slug=endpoint.slug,
        name=endpoint.name,
        created_at=endpoint.created_at,
        expires_at=endpoint.expires_at,
        retention_count=endpoint.retention_count,
        retention_days=endpoint.retention_days,
        replay_target_url=endpoint.replay_target_url,
        webhook_count=webhook_count,
    )


@router.get("", response_model=EndpointListResponse)
async def list_endpoints(
    session: AsyncSession = Depends(get_db),
    page: int = Query(1, ge=1),
    page_size: int = Query(50, ge=1, le=100),
):
    """List all endpoints with pagination."""
    # Get total count
    count_query = select(func.count(Endpoint.id))
    result = await session.execute(count_query)
    total = result.scalar() or 0

    # Get endpoints with webhook counts
    offset = (page - 1) * page_size
    query = (
        select(Endpoint)
        .order_by(Endpoint.created_at.desc())
        .offset(offset)
        .limit(page_size)
    )
    result = await session.execute(query)
    endpoints = result.scalars().all()

    # Get webhook counts for each endpoint
    endpoint_responses = []
    for endpoint in endpoints:
        count_result = await session.execute(
            select(func.count()).select_from(Endpoint).where(Endpoint.id == endpoint.id)
        )
        # Get actual webhook count
        from ..models import Webhook

        wc_result = await session.execute(
            select(func.count(Webhook.id)).where(Webhook.endpoint_id == endpoint.id)
        )
        webhook_count = wc_result.scalar() or 0
        endpoint_responses.append(endpoint_to_response(endpoint, webhook_count))

    return EndpointListResponse(
        endpoints=endpoint_responses,
        total=total,
    )


@router.post("", response_model=EndpointResponse, status_code=status.HTTP_201_CREATED)
async def create_endpoint(
    data: EndpointCreate,
    session: AsyncSession = Depends(get_db),
):
    """Create a new endpoint."""
    # Generate slug if not provided
    if data.slug:
        slug = data.slug
    else:
        slug = str(uuid.uuid4())

    # Check slug uniqueness
    existing = await session.execute(
        select(Endpoint).where(Endpoint.slug == slug)
    )
    if existing.scalar_one_or_none():
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Endpoint with slug '{slug}' already exists",
        )

    endpoint = Endpoint(
        slug=slug,
        name=data.name,
        retention_count=data.retention_count,
        retention_days=data.retention_days,
        replay_target_url=data.replay_target_url,
    )

    try:
        session.add(endpoint)
        await session.flush()
        await session.refresh(endpoint)
    except IntegrityError:
        await session.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Endpoint with this slug already exists",
        )

    return endpoint_to_response(endpoint, webhook_count=0)


@router.get("/{endpoint_id}", response_model=EndpointResponse)
async def get_endpoint(
    endpoint_id: str,
    session: AsyncSession = Depends(get_db),
):
    """Get a specific endpoint by ID."""
    result = await session.execute(
        select(Endpoint).where(Endpoint.id == endpoint_id)
    )
    endpoint = result.scalar_one_or_none()

    if not endpoint:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Endpoint not found",
        )

    # Get webhook count
    from ..models import Webhook

    wc_result = await session.execute(
        select(func.count(Webhook.id)).where(Webhook.endpoint_id == endpoint.id)
    )
    webhook_count = wc_result.scalar() or 0

    return endpoint_to_response(endpoint, webhook_count)


@router.put("/{endpoint_id}", response_model=EndpointResponse)
async def update_endpoint(
    endpoint_id: str,
    data: EndpointUpdate,
    session: AsyncSession = Depends(get_db),
):
    """Update an endpoint."""
    result = await session.execute(
        select(Endpoint).where(Endpoint.id == endpoint_id)
    )
    endpoint = result.scalar_one_or_none()

    if not endpoint:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Endpoint not found",
        )

    # Update fields if provided
    if data.name is not None:
        endpoint.name = data.name
    if data.slug is not None:
        # Check slug uniqueness (excluding this endpoint)
        existing = await session.execute(
            select(Endpoint).where(
                Endpoint.slug == data.slug,
                Endpoint.id != endpoint_id,
            )
        )
        if existing.scalar_one_or_none():
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Slug '{data.slug}' is already in use",
            )
        endpoint.slug = data.slug
    if data.retention_count is not None:
        endpoint.retention_count = data.retention_count
    if data.retention_days is not None:
        endpoint.retention_days = data.retention_days
    if data.replay_target_url is not None:
        endpoint.replay_target_url = data.replay_target_url
    if data.expires_at is not None:
        endpoint.expires_at = data.expires_at

    await session.flush()
    await session.refresh(endpoint)

    # Get webhook count
    from ..models import Webhook

    wc_result = await session.execute(
        select(func.count(Webhook.id)).where(Webhook.endpoint_id == endpoint.id)
    )
    webhook_count = wc_result.scalar() or 0

    return endpoint_to_response(endpoint, webhook_count)


@router.delete("/{endpoint_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_endpoint(
    endpoint_id: str,
    session: AsyncSession = Depends(get_db),
):
    """Delete an endpoint and all its webhooks."""
    result = await session.execute(
        select(Endpoint).where(Endpoint.id == endpoint_id)
    )
    endpoint = result.scalar_one_or_none()

    if not endpoint:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Endpoint not found",
        )

    await session.delete(endpoint)
    await session.flush()

    return None