from __future__ import annotations

from collections import defaultdict, deque
from datetime import datetime, timezone
from typing import Callable

from fastapi import Request, Response
from fastapi.responses import JSONResponse
from starlette.middleware.base import BaseHTTPMiddleware

from app.core.logging import logger


class RateLimitMiddleware(BaseHTTPMiddleware):
    """Rate limiting middleware with in-memory storage."""
    
    def __init__(
        self,
        app,
        requests_per_minute: int = 60,
        requests_per_hour: int = 1000,
        burst_limit: int = 10,
    ):
        super().__init__(app)
        self.requests_per_minute = requests_per_minute
        self.requests_per_hour = requests_per_hour
        self.burst_limit = burst_limit
        # In-memory storage: {ip: deque of timestamps}
        self.minute_store: dict[str, deque[float]] = defaultdict(deque)
        self.hour_store: dict[str, deque[float]] = defaultdict(deque)
        self.burst_store: dict[str, deque[float]] = defaultdict(deque)
    
    def _cleanup_old_requests(self, store: dict[str, deque[float]], window_seconds: float) -> None:
        """Remove requests older than the time window."""
        now = datetime.now(timezone.utc).timestamp()
        for ip, timestamps in list(store.items()):
            while timestamps and (now - timestamps[0]) > window_seconds:
                timestamps.popleft()
            if not timestamps:
                del store[ip]
    
    def _check_rate_limit(self, ip: str, store: dict[str, deque[float]], limit: int, window_seconds: float) -> bool:
        """Check if the IP has exceeded the rate limit."""
        now = datetime.now(timezone.utc).timestamp()
        self._cleanup_old_requests(store, window_seconds)
        
        timestamps = store[ip]
        
        # Check burst limit (requests in last 10 seconds)
        if window_seconds == 10:
            if len(timestamps) >= self.burst_limit:
                return False
        
        if len(timestamps) >= limit:
            return False
        
        timestamps.append(now)
        return True
    
    async def dispatch(self, request: Request, call_next: Callable) -> Response:
        # Skip rate limiting for health checks
        if request.url.path in {"/health", "/api/v1/health"}:
            return await call_next(request)
        
        ip = request.client.host if request.client else "unknown"
        
        # Check burst limit (10 requests in 10 seconds)
        if not self._check_rate_limit(ip, self.burst_store, self.burst_limit, 10):
            logger.warning(f"Burst limit exceeded for IP: {ip}")
            return JSONResponse(
                status_code=429,
                content={
                    "detail": "Too many requests. Please slow down.",
                    "retry_after": 10
                },
                headers={"Retry-After": "10"}
            )
        
        # Check minute limit
        if not self._check_rate_limit(ip, self.minute_store, self.requests_per_minute, 60):
            logger.warning(f"Minute rate limit exceeded for IP: {ip}")
            return JSONResponse(
                status_code=429,
                content={
                    "detail": "Rate limit exceeded. Please try again later.",
                    "retry_after": 60
                },
                headers={"Retry-After": "60"}
            )
        
        # Check hour limit
        if not self._check_rate_limit(ip, self.hour_store, self.requests_per_hour, 3600):
            logger.warning(f"Hour rate limit exceeded for IP: {ip}")
            return JSONResponse(
                status_code=429,
                content={
                    "detail": "Hourly rate limit exceeded. Please try again later.",
                    "retry_after": 3600
                },
                headers={"Retry-After": "3600"}
            )
        
        return await call_next(request)


class BruteForceProtectionMiddleware(BaseHTTPMiddleware):
    """Brute force protection for authentication endpoints."""
    
    def __init__(self, app, max_attempts: int = 5, lockout_minutes: int = 15):
        super().__init__(app)
        self.max_attempts = max_attempts
        self.lockout_minutes = lockout_minutes
        # Store failed attempts: {email_or_ip: deque of timestamps}
        self.failed_attempts: dict[str, deque[float]] = defaultdict(deque)
        self.locked_accounts: dict[str, float] = {}  # {email_or_ip: unlock_time}
    
    def _cleanup_old_attempts(self) -> None:
        """Clean up old failed attempts and expired lockouts."""
        now = datetime.now(timezone.utc).timestamp()
        
        # Clean up old attempts
        for key, timestamps in list(self.failed_attempts.items()):
            while timestamps and (now - timestamps[0]) > (self.lockout_minutes * 60):
                timestamps.popleft()
            if not timestamps:
                del self.failed_attempts[key]
        
        # Clean up expired lockouts
        for key in list(self.locked_accounts.keys()):
            if now > self.locked_accounts[key]:
                del self.locked_accounts[key]
    
    def _is_locked(self, key: str) -> bool:
        """Check if an account/IP is locked."""
        now = datetime.now(timezone.utc).timestamp()
        unlock_time = self.locked_accounts.get(key)
        return unlock_time is not None and now < unlock_time
    
    def _record_failed_attempt(self, key: str) -> None:
        """Record a failed attempt and lock if threshold reached."""
        now = datetime.now(timezone.utc).timestamp()
        self.failed_attempts[key].append(now)
        
        if len(self.failed_attempts[key]) >= self.max_attempts:
            self.locked_accounts[key] = now + (self.lockout_minutes * 60)
            logger.warning(f"Account/IP locked due to too many failed attempts: {key}")
    
    def _record_successful_attempt(self, key: str) -> None:
        """Clear failed attempts on successful authentication."""
        if key in self.failed_attempts:
            del self.failed_attempts[key]
        if key in self.locked_accounts:
            del self.locked_accounts[key]
    
    async def dispatch(self, request: Request, call_next: Callable) -> Response:
        # Only apply to auth endpoints
        if not request.url.path.startswith("/api/v1/auth"):
            return await call_next(request)
        
        self._cleanup_old_attempts()
        
        # Get identifier (email for login/signup, IP for others)
        identifier = request.client.host if request.client else "unknown"
        if request.method in {"POST"} and request.url.path in {
            "/api/v1/auth/login",
            "/api/v1/auth/signup",
        }:
            # Try to extract email from request body
            try:
                import json
                body = await request.body()
                if body:
                    data = json.loads(body.decode())
                    email = data.get("email")
                    if email:
                        identifier = email
            except:
                pass
        
        # Check if locked
        if self._is_locked(identifier):
            remaining = int(self.locked_accounts[identifier] - datetime.now(timezone.utc).timestamp())
            return JSONResponse(
                status_code=423,
                content={
                    "detail": "Account temporarily locked due to too many failed attempts.",
                    "retry_after": remaining
                },
                headers={"Retry-After": str(remaining)}
            )
        
        response = await call_next(request)
        
        # Track failed/successful attempts based on status code
        if response.status_code in {401, 403, 422}:
            self._record_failed_attempt(identifier)
        elif response.status_code in {200, 201} and request.url.path in {
            "/api/v1/auth/login",
            "/api/v1/auth/signup",
        }:
            self._record_successful_attempt(identifier)
        
        return response
