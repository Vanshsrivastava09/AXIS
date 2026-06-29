from __future__ import annotations

from datetime import datetime, timedelta, timezone
from typing import Any

import httpx
from fastapi import HTTPException, status

from app.config import settings
from app.core.jwks import verify_jwt


SUPABASE_AUTH_API_VERSION = "v1"


def _require_supabase_config() -> tuple[str, str]:
    if not settings.supabase_url:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Supabase URL is not configured",
        )
    if not settings.supabase_anon_key:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Supabase anon key is not configured",
        )
    return settings.supabase_url.rstrip("/"), settings.supabase_anon_key


def _auth_headers() -> dict[str, str]:
    _, anon_key = _require_supabase_config()
    return {
        "apikey": anon_key,
        "Content-Type": "application/json",
    }


def _is_valid_token_payload(payload: dict[str, Any]) -> bool:
    exp = payload.get("exp")
    if not exp:
        return False
    return datetime.now(timezone.utc) < datetime.fromtimestamp(exp, tz=timezone.utc)


def _extract_session_tokens(data: dict[str, Any]) -> dict[str, str] | None:
    access_token = data.get("access_token")
    refresh_token = data.get("refresh_token")

    if not access_token or not refresh_token:
        return None

    return {
        "access_token": access_token,
        "refresh_token": refresh_token,
    }

async def signup_with_password(email: str, password: str) -> dict[str, str]:
    base_url, _ = _require_supabase_config()
    endpoint = f"{base_url}/auth/{SUPABASE_AUTH_API_VERSION}/signup"
    body = {"email": email, "password": password}

    async with httpx.AsyncClient(timeout=10.0) as client:
        response = await client.post(endpoint, json=body, headers=_auth_headers())

    print("STATUS:", response.status_code)
    print("BODY:", response.text)

    if response.status_code >= 400:
        detail = response.json().get("msg", "Unable to sign up")
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=detail)

    data = response.json()

    session = _extract_session_tokens(data)

    return {
    "session": session,
    "user": data.get("user"),
     }


async def login_with_password(email: str, password: str) -> dict[str, str]:
    base_url, _ = _require_supabase_config()
    endpoint = f"{base_url}/auth/{SUPABASE_AUTH_API_VERSION}/token?grant_type=password"
    body = {"email": email, "password": password}

    async with httpx.AsyncClient(timeout=10.0) as client:
        response = await client.post(endpoint, json=body, headers=_auth_headers())

    if response.status_code >= 400:
       print(response.text)
       raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=response.text,
      )

    return _extract_session_tokens(response.json())


async def send_password_reset_email(email: str) -> None:
    base_url, _ = _require_supabase_config()
    endpoint = f"{base_url}/auth/{SUPABASE_AUTH_API_VERSION}/recover"
    body = {"email": email}

    async with httpx.AsyncClient(timeout=10.0) as client:
        response = await client.post(endpoint, json=body, headers=_auth_headers())

    if response.status_code >= 400:
        detail = response.json().get("msg", "Unable to send password reset email")
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=detail)


async def refresh_session(refresh_token: str) -> dict[str, Any]:
    base_url, _ = _require_supabase_config()
    endpoint = f"{base_url}/auth/{SUPABASE_AUTH_API_VERSION}/token?grant_type=refresh_token"

    async with httpx.AsyncClient(timeout=10.0) as client:
        response = await client.post(
            endpoint,
            json={"refresh_token": refresh_token},
            headers=_auth_headers(),
        )

    if response.status_code >= 400:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid refresh token")
    data = response.json()
    if "access_token" not in data or "refresh_token" not in data:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid refresh response")
    return data


async def revoke_session(access_token: str) -> None:
    base_url, _ = _require_supabase_config()
    endpoint = f"{base_url}/auth/{SUPABASE_AUTH_API_VERSION}/logout"
    headers = {
        **_auth_headers(),
        "Authorization": f"Bearer {access_token}",
    }

    async with httpx.AsyncClient(timeout=10.0) as client:
        response = await client.post(endpoint, headers=headers)

    if response.status_code >= 400:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Unable to logout")


def validate_access_token(access_token: str) -> dict[str, Any]:
    payload = verify_jwt(access_token, audience=settings.supabase_audience)
    if not _is_valid_token_payload(payload):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Access token expired")
    return payload


def cookie_expiry(ttl_seconds: int) -> datetime:
    return datetime.now(timezone.utc) + timedelta(seconds=ttl_seconds)
