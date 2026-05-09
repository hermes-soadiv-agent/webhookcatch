"""Replay service — forward captured webhooks to target URLs."""

import logging
import time
from typing import Any

import httpx

from ..schemas import ReplayRequest, ReplayResponse

logger = logging.getLogger(__name__)


async def forward_webhook(
    method: str,
    url: str,
    headers: dict[str, Any],
    body: str | None,
    timeout: float = 30.0,
) -> ReplayResponse:
    """
    Forward a webhook to a target URL preserving method, headers, and body.

    Args:
        method: HTTP method (GET, POST, PUT, PATCH, DELETE)
        url: Target URL to forward to
        headers: HTTP headers to send
        body: Request body
        timeout: Request timeout in seconds

    Returns:
        ReplayResponse with success status and response details
    """
    start_time = time.time()

    try:
        async with httpx.AsyncClient(timeout=timeout) as client:
            # Build the request
            request_kwargs: dict[str, Any] = {
                "method": method.upper(),
                "url": url,
                "headers": headers,
            }

            # Only add content if body exists
            if body is not None:
                request_kwargs["content"] = body.encode("utf-8") if isinstance(body, str) else body

            response = await client.request(**request_kwargs)
            duration_ms = (time.time() - start_time) * 1000

            # Try to get response text
            try:
                response_body = response.text
            except Exception:
                response_body = None

            return ReplayResponse(
                success=True,
                status_code=response.status_code,
                response_body=response_body,
                error=None,
                duration_ms=round(duration_ms, 2),
            )

    except httpx.TimeoutException as e:
        duration_ms = (time.time() - start_time) * 1000
        logger.warning(f"Replay timeout for {url}: {e}")
        return ReplayResponse(
            success=False,
            status_code=None,
            response_body=None,
            error=f"Request timeout after {timeout}s",
            duration_ms=round(duration_ms, 2),
        )

    except httpx.RequestError as e:
        duration_ms = (time.time() - start_time) * 1000
        logger.error(f"Replay request error for {url}: {e}")
        return ReplayResponse(
            success=False,
            status_code=None,
            response_body=None,
            error=f"Request failed: {str(e)}",
            duration_ms=round(duration_ms, 2),
        )

    except Exception as e:
        duration_ms = (time.time() - start_time) * 1000
        logger.error(f"Unexpected replay error for {url}: {e}")
        return ReplayResponse(
            success=False,
            status_code=None,
            response_body=None,
            error=f"Unexpected error: {str(e)}",
            duration_ms=round(duration_ms, 2),
        )


def build_replay_headers(
    original_headers: dict[str, Any],
    additional_headers: dict[str, str] | None = None,
) -> dict[str, str]:
    """
    Build headers for replay, copying original headers and adding extras.

    Args:
        original_headers: Original webhook headers
        additional_headers: Extra headers to add

    Returns:
        Merged headers dict
    """
    headers = {}

    # Copy original headers, converting keys to strings
    for key, value in original_headers.items():
        if isinstance(value, list):
            headers[str(key)] = ", ".join(str(v) for v in value)
        else:
            headers[str(key)] = str(value)

    # Add additional headers
    if additional_headers:
        headers.update(additional_headers)

    # Remove hop-by-hop headers
    hop_by_hop = {
        "host", "connection", "keep-alive", "proxy-authenticate",
        "proxy-authorization", "te", "trailers", "transfer-encoding", "upgrade",
    }
    for header in hop_by_hop:
        headers.pop(header, None)

    return headers