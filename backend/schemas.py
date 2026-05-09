"""Pydantic v2 schemas for API request/response validation."""

from datetime import datetime
from typing import Any

from pydantic import BaseModel, ConfigDict, Field, field_validator


# --- Endpoint Schemas ---


class EndpointCreate(BaseModel):
    """Schema for creating a new endpoint."""

    slug: str | None = Field(None, min_length=1, max_length=64, description="Custom slug for the endpoint URL")
    name: str = Field("", max_length=128, description="Human-readable name")
    retention_count: int = Field(500, ge=1, le=10000, description="Max webhooks to retain")
    retention_days: int = Field(7, ge=1, le=365, description="Days to retain webhooks")
    replay_target_url: str | None = Field(None, max_length=512, description="Default replay target URL")

    @field_validator("slug")
    @classmethod
    def validate_slug(cls, v: str | None) -> str | None:
        if v is not None:
            # Only allow alphanumeric, hyphens, underscores
            import re
            if not re.match(r"^[a-zA-Z0-9_-]+$", v):
                raise ValueError("Slug can only contain letters, numbers, hyphens, and underscores")
        return v


class EndpointUpdate(BaseModel):
    """Schema for updating an endpoint."""

    name: str | None = Field(None, max_length=128)
    slug: str | None = Field(None, min_length=1, max_length=64)
    retention_count: int | None = Field(None, ge=1, le=10000)
    retention_days: int | None = Field(None, ge=1, le=365)
    replay_target_url: str | None = Field(None, max_length=512)
    expires_at: datetime | None = None

    @field_validator("slug")
    @classmethod
    def validate_slug(cls, v: str | None) -> str | None:
        if v is not None:
            import re
            if not re.match(r"^[a-zA-Z0-9_-]+$", v):
                raise ValueError("Slug can only contain letters, numbers, hyphens, and underscores")
        return v


class EndpointResponse(BaseModel):
    """Schema for endpoint response."""

    model_config = ConfigDict(from_attributes=True)

    id: str
    slug: str
    name: str
    created_at: datetime
    expires_at: datetime | None
    retention_count: int
    retention_days: int
    replay_target_url: str | None
    webhook_count: int = 0


class EndpointListResponse(BaseModel):
    """Schema for list of endpoints."""

    endpoints: list[EndpointResponse]
    total: int


# --- Webhook Schemas ---


class WebhookResponse(BaseModel):
    """Schema for webhook response."""

    model_config = ConfigDict(from_attributes=True)

    id: str
    endpoint_id: str
    method: str
    headers: dict[str, Any]
    query_params: dict[str, Any]
    body: str | None
    body_binary: str | None
    content_type: str | None
    size_bytes: int
    ip_address: str
    received_at: datetime
    replay_count: int
    last_replayed_at: datetime | None


class WebhookListResponse(BaseModel):
    """Schema for list of webhooks."""

    webhooks: list[WebhookResponse]
    total: int
    page: int
    page_size: int


# --- Replay Schemas ---


class ReplayRequest(BaseModel):
    """Schema for replay request."""

    target_url: str = Field(..., description="URL to send the webhook to")
    headers: dict[str, str] = Field(
        default_factory=dict, description="Additional headers to include"
    )


class ReplayResponse(BaseModel):
    """Schema for replay response."""

    success: bool
    status_code: int | None
    response_body: str | None
    error: str | None
    duration_ms: float | None


class WebhookExportResponse(BaseModel):
    """Schema for webhook export as curl command."""

    curl_command: str


# --- Verification Schemas ---


class VerifyRequest(BaseModel):
    """Schema for HMAC verification request."""

    payload: str = Field(..., description="Raw request body")
    signature: str = Field(..., description="HMAC signature to verify")
    secret: str = Field(..., description="Secret key used for HMAC")


class VerifyResponse(BaseModel):
    """Schema for verification response."""

    valid: bool
    algorithm: str


# --- Health Check ---


class HealthResponse(BaseModel):
    """Schema for health check."""

    status: str
    version: str
