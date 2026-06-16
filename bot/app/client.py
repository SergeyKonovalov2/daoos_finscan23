from __future__ import annotations

from typing import Any

import httpx

from .config import settings


async def upload_statement(
    *,
    telegram_id: int,
    username: str | None,
    first_name: str | None,
    file_name: str,
    content: bytes,
) -> dict[str, Any]:
    async with httpx.AsyncClient(timeout=120) as client:
        response = await client.post(
            f"{settings.backend_url}/api/v1/uploads",
            data={
                "telegram_id": str(telegram_id),
                "username": username or "",
                "first_name": first_name or "",
            },
            files={"file": (file_name, content, "application/pdf")},
        )
        response.raise_for_status()
        return response.json()


async def fetch_report(upload_id: str) -> dict[str, Any]:
    async with httpx.AsyncClient(timeout=60) as client:
        response = await client.get(f"{settings.backend_url}/api/v1/reports/{upload_id}")
        response.raise_for_status()
        return response.json()


async def fetch_my_reports(telegram_id: int) -> list[dict[str, Any]]:
    async with httpx.AsyncClient(timeout=60) as client:
        response = await client.get(
            f"{settings.backend_url}/api/v1/my-reports",
            params={"telegram_id": telegram_id},
        )
        response.raise_for_status()
        return response.json()
