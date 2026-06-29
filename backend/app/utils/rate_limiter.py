import asyncio
import time
from typing import Optional


class TokenBucket:
    def __init__(self, rate: float, capacity: Optional[float] = None):
        # rate: tokens per second
        self.rate = rate
        self.capacity = capacity or rate
        self._tokens = self.capacity
        self._last = time.monotonic()
        self._lock = asyncio.Lock()

    async def consume(self, tokens: float = 1.0) -> None:
        async with self._lock:
            now = time.monotonic()
            elapsed = now - self._last
            self._last = now
            self._tokens = min(self.capacity, self._tokens + elapsed * self.rate)
            if tokens <= self._tokens:
                self._tokens -= tokens
                return
            # need to wait
            deficit = tokens - self._tokens
            wait = deficit / self.rate
        await asyncio.sleep(wait)


class AsyncRateLimiter:
    def __init__(self, qps: float = 5.0):
        self.bucket = TokenBucket(rate=qps)

    async def __aenter__(self):
        await self.bucket.consume(1)
        return self

    async def __aexit__(self, exc_type, exc, tb):
        return False

    async def acquire(self):
        await self.bucket.consume(1)
