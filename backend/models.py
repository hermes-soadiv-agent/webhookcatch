"""SQLAlchemy models for WebhookCatch."""

import uuid
from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, Integer, String, Text
from sqlalchemy.dialects.sqlite import JSON
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship
from sqlalchemy.sql import func


class Base(DeclarativeBase):
    """Base class for all models."""

    pass


class Endpoint(Base):
    """Endpoint model — represents a unique webhook capture URL."""

    __tablename__ = "endpoints"

    id: Mapped[str] = mapped_column(
        String(36), primary_key=True, default=lambda: str(uuid.uuid4())
    )
    slug: Mapped[str] = mapped_column(String(64), unique=True, index=True)
    name: Mapped[str] = mapped_column(String(128), default="")
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
    expires_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    retention_count: Mapped[int] = mapped_column(Integer, default=500)
    retention_days: Mapped[int] = mapped_column(Integer, default=7)
    replay_target_url: Mapped[str | None] = mapped_column(String(512), nullable=True)

    # Relationship to webhooks
    webhooks: Mapped[list["Webhook"]] = relationship(
        "Webhook", back_populates="endpoint", cascade="all, delete-orphan"
    )

    def __repr__(self) -> str:
        return f"<Endpoint(id={self.id}, slug={self.slug})>"


class Webhook(Base):
    """Webhook model — stores captured webhook request data."""

    __tablename__ = "webhooks"

    id: Mapped[str] = mapped_column(
        String(36), primary_key=True, default=lambda: str(uuid.uuid4())
    )
    endpoint_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("endpoints.id", ondelete="CASCADE"), index=True
    )
    method: Mapped[str] = mapped_column(String(10), index=True)
    headers: Mapped[dict] = mapped_column(JSON, default=dict)
    query_params: Mapped[dict] = mapped_column(JSON, default=dict)
    body: Mapped[str | None] = mapped_column(Text, nullable=True)
    body_binary: Mapped[str | None] = mapped_column(
        Text, nullable=True
    )  # base64 encoded binary data
    content_type: Mapped[str | None] = mapped_column(String(128), nullable=True)
    size_bytes: Mapped[int] = mapped_column(Integer, default=0)
    ip_address: Mapped[str] = mapped_column(String(45), default="")
    received_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), index=True
    )
    replay_count: Mapped[int] = mapped_column(Integer, default=0)
    last_replayed_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )

    # Relationship to endpoint
    endpoint: Mapped["Endpoint"] = relationship("Endpoint", back_populates="webhooks")

    def __repr__(self) -> str:
        return f"<Webhook(id={self.id}, method={self.method}, endpoint_id={self.endpoint_id})>"
