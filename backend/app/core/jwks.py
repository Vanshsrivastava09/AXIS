import time
from typing import Dict, Any

import httpx
from jose import jwt

from app.config import settings

_cached_jwks: Dict[str, Any] = {}
_cached_jwks_expiry = 0


def _fetch_jwks() -> Dict[str, Any]:
    global _cached_jwks, _cached_jwks_expiry
    if _cached_jwks and time.time() < _cached_jwks_expiry:
        return _cached_jwks

    if not settings.supabase_jwks_url:
        raise RuntimeError("SUPABASE_JWKS_URL is not configured")

    resp = httpx.get(settings.supabase_jwks_url, timeout=10.0)
    resp.raise_for_status()
    data = resp.json()
    _cached_jwks = data
    _cached_jwks_expiry = time.time() + 60 * 60  # cache 1 hour
    return _cached_jwks


def verify_jwt(token: str, audience: str | None = None) -> Dict[str, Any]:
    jwks = _fetch_jwks()
    unverified = jwt.get_unverified_header(token)
    kid = unverified.get("kid")
    if not kid:
        raise RuntimeError("Invalid token header; no kid")

    key = next((k for k in jwks.get("keys", []) if k.get("kid") == kid), None)
    if not key:
        raise RuntimeError("Unable to find matching JWKS key")

    # jose supports passing the jwk directly
    options = {"verify_aud": bool(audience)}
    payload = jwt.decode(token, key, algorithms=["RS256"], audience=audience or settings.supabase_audience, options=options)
    return payload
