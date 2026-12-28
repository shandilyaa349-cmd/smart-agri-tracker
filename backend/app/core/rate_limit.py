from __future__ import annotations

import logging
import math
import threading
import time
from collections import defaultdict, deque

from fastapi import HTTPException, Request, status

from app.core.config import get_settings

logger = logging.getLogger(__name__)


class SlidingWindowRateLimiter:
    """Thread-safe in-memory sliding-window rate limiter fallback."""

    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._hits: dict[str, deque[float]] = defaultdict(deque)

    def check(self, key: str, limit: int, window_seconds: int = 60) -> tuple[bool, int]:
        now = time.monotonic()
        cutoff = now - window_seconds
        with self._lock:
            bucket = self._hits[key]
            while bucket and bucket[0] <= cutoff:
                bucket.popleft()
            if len(bucket) >= limit:
                retry_after = max(1, math.ceil(window_seconds - (now - bucket[0])))
                return False, retry_after
            bucket.append(now)
            return True, 0

    def reset(self) -> None:
        with self._lock:
            self._hits.clear()


class RedisRateLimiter:
    """Atomic Redis fixed-window rate limiter (`INCR` + `EXPIRE`)."""

    def __init__(self, redis_client) -> None:
        self._client = redis_client

    def check(self, key: str, limit: int, window_seconds: int = 60) -> tuple[bool, int]:
        redis_key = f"ftw:rl:{key}"
        count = int(self._client.incr(redis_key))
        if count == 1:
            self._client.expire(redis_key, window_seconds)
        if count > limit:
            ttl = int(self._client.ttl(redis_key) or window_seconds)
            return False, max(1, ttl)
        return True, 0


class HybridRateLimiter:
    """Uses Redis when REDIS_URL is configured and reachable; falls back honestly to in-memory."""

    def __init__(self) -> None:
        self._memory = SlidingWindowRateLimiter()
        self._redis_client = None
        self._redis_url_loaded: str | None = None
        self._warned_prod = False

    def _get_redis_limiter(self) -> RedisRateLimiter | None:
        settings = get_settings()
        url = (settings.REDIS_URL or "").strip()
        if not url:
            if settings.is_production and not self._warned_prod:
                logger.warning(
                    "REDIS_URL is unset in production; using single-process in-memory rate limiter."
                )
                self._warned_prod = True
            return None

        if self._redis_client is None or self._redis_url_loaded != url:
            try:
                import redis

                client = redis.Redis.from_url(url, socket_connect_timeout=1.5, socket_timeout=1.5)
                client.ping()
                self._redis_client = client
                self._redis_url_loaded = url
            except Exception as exc:
                logger.warning("Redis unavailable (%s); falling back to in-memory limiter.", exc.__class__.__name__)
                self._redis_client = None
                return None

        return RedisRateLimiter(self._redis_client)

    def active_backend(self) -> str:
        return "redis" if self._get_redis_limiter() is not None else "in_memory"

    def check(self, key: str, limit: int, window_seconds: int = 60) -> tuple[bool, int]:
        rl = self._get_redis_limiter()
        if rl is not None:
            try:
                return rl.check(key, limit, window_seconds)
            except Exception as exc:
                logger.warning("Redis check failed (%s); falling back to in-memory limiter.", exc.__class__.__name__)
        return self._memory.check(key, limit, window_seconds)

    def reset(self) -> None:
        self._memory.reset()
        self._redis_client = None
        self._redis_url_loaded = None


auth_rate_limiter = HybridRateLimiter()


def enforce_auth_rate_limit(bucket: str):
    def _dep(request: Request) -> None:
        settings = get_settings()
        if not settings.RATE_LIMIT_ENABLED:
            return
        client_host = request.client.host if request.client else "unknown"
        key = f"{bucket}:{client_host}"
        allowed, retry_after = auth_rate_limiter.check(
            key=key,
            limit=settings.RATE_LIMIT_AUTH_PER_MINUTE,
            window_seconds=60,
        )
        if not allowed:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="Too many authentication requests. Please retry shortly.",
                headers={"Retry-After": str(retry_after)},
            )

    return _dep
