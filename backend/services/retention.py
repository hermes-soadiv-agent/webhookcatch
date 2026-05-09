"""Retention service — cleanup old webhooks based on endpoint retention policy."""

import logging
from datetime import datetime, timedelta, timezone

from sqlalchemy import delete, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from ..models import Endpoint, Webhook

logger = logging.getLogger(__name__)


async def cleanup_old_webhooks(session: AsyncSession) -> int:
    """
    Clean up webhooks that exceed retention policy for their endpoint.

    Retention is based on:
    1. retention_days: webhooks older than this are deleted
    2. retention_count: excess webhooks beyond this limit are deleted (oldest first)

    Returns the number of webhooks deleted.
    """
    deleted_count = 0
    now = datetime.now(timezone.utc)

    # Get all endpoints with their retention settings
    result = await session.execute(select(Endpoint))
    endpoints = result.scalars().all()

    for endpoint in endpoints:
        # Calculate cutoff date for retention_days
        cutoff_date = now - timedelta(days=endpoint.retention_days)

        # Find webhooks to delete by age
        old_webhooks_query = select(Webhook.id).where(
            Webhook.endpoint_id == endpoint.id,
            Webhook.received_at < cutoff_date,
        )
        result = await session.execute(old_webhooks_query)
        old_ids = list(result.scalars().all())

        if old_ids:
            await session.execute(
                delete(Webhook).where(Webhook.id.in_(old_ids))
            )
            deleted_count += len(old_ids)
            logger.info(
                f"Deleted {len(old_ids)} webhooks older than {endpoint.retention_days} days "
                f"for endpoint {endpoint.id}"
            )

        # Handle retention_count: keep only the newest N webhooks
        count_query = select(func.count(Webhook.id)).where(
            Webhook.endpoint_id == endpoint.id
        )
        result = await session.execute(count_query)
        total_count = result.scalar() or 0

        if total_count > endpoint.retention_count:
            excess = total_count - endpoint.retention_count
            # Get oldest webhooks to delete
            excess_query = (
                select(Webhook.id)
                .where(Webhook.endpoint_id == endpoint.id)
                .order_by(Webhook.received_at.asc())
                .limit(excess)
            )
            result = await session.execute(excess_query)
            excess_ids = list(result.scalars().all())

            if excess_ids:
                await session.execute(
                    delete(Webhook).where(Webhook.id.in_(excess_ids))
                )
                deleted_count += len(excess_ids)
                logger.info(
                    f"Deleted {len(excess_ids)} excess webhooks exceeding "
                    f"retention_count={endpoint.retention_count} for endpoint {endpoint.id}"
                )

    return deleted_count


async def cleanup_expired_endpoints(session: AsyncSession) -> int:
    """
    Clean up endpoints that have expired.
    Returns the number of endpoints deleted.
    """
    now = datetime.now(timezone.utc)

    result = await session.execute(
        select(Endpoint).where(
            Endpoint.expires_at.isnot(None),
            Endpoint.expires_at < now,
        )
    )
    expired_endpoints = result.scalars().all()

    deleted_count = len(expired_endpoints)

    for endpoint in expired_endpoints:
        await session.delete(endpoint)
        logger.info(f"Deleted expired endpoint {endpoint.id}")

    return deleted_count