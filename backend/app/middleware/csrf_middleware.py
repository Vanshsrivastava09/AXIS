from __future__ import annotations

import secrets
from typing import Callable

from fastapi import FastAPI, Request, Response
from fastapi.responses import JSONResponse
from starlette.middleware.base import BaseHTTPMiddleware


class CSRFMiddleware(BaseHTTPMiddleware):
    """CSRF protection middleware for FastAPI."""
    
    def __init__(self, app: FastAPI, secret: str | None = None):
        super().__init__(app)
        self.csrf_secret = secret or secrets.token_urlsafe(32)
        self.csrf_cookie_name = "csrf_token"
        self.csrf_header_name = "X-CSRF-Token"
    
    async def dispatch(self, request: Request, call_next: Callable) -> Response:
        # Skip CSRF for safe methods
        if request.method in {"GET", "HEAD", "OPTIONS"}:
            return await call_next(request)
        
        # Skip CSRF for API endpoints that use HttpOnly cookies
        if request.url.path.startswith("/api/v1/auth"):
            # Auth endpoints are protected by HttpOnly cookies
            return await call_next(request)
        
        # Check CSRF token for state-changing requests
        csrf_token = request.headers.get(self.csrf_header_name)
        cookie_token = request.cookies.get(self.csrf_cookie_name)
        
        if not csrf_token or not cookie_token or csrf_token != cookie_token:
            return JSONResponse(
                status_code=403,
                content={"detail": "CSRF token validation failed"}
            )
        
        return await call_next(request)
