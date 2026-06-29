import asyncio
import random
from functools import wraps
from typing import Callable, Any


class RetryError(Exception):
    pass


def async_retry(retries: int = 3, base_delay: float = 0.5, jitter: float = 0.1, exceptions: tuple = (Exception,)):
    def decorator(func: Callable):
        @wraps(func)
        async def wrapper(*args, **kwargs):
            last_exc = None
            for attempt in range(1, retries + 1):
                try:
                    return await func(*args, **kwargs)
                except exceptions as exc:
                    last_exc = exc
                    delay = base_delay * (2 ** (attempt - 1))
                    delay = delay + random.uniform(0, jitter)
                    await asyncio.sleep(delay)
            raise RetryError(f"All {retries} retries failed") from last_exc

        return wrapper

    return decorator
