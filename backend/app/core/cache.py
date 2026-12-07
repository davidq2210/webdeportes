import asyncio
import time
from typing import Any, Optional


class TTLCache:
    """
    Caché en memoria asíncrona con TTL (Time To Live).
    Optimizada para responder en <5ms en peticiones cacheadas y evitar peticiones
    concurrentes duplicadas (thundering herd problem).
    """

    def __init__(self, default_ttl: float = 45.0):
        self.default_ttl = default_ttl
        self._cache: dict[tuple[str, int], dict[str, Any]] = {}
        self._lock = asyncio.Lock()

    def get(self, key: tuple[str, int]) -> Optional[dict[str, Any]]:
        """
        Obtiene un elemento de la caché si no ha expirado.
        """
        if key in self._cache:
            entry = self._cache[key]
            now = time.time()
            if now < entry["expires_at"]:
                return {
                    "data": entry["data"],
                    "cached_at": entry["cached_at"],
                    "expires_in": max(0, int(entry["expires_at"] - now)),
                }
            else:
                # Expiró
                del self._cache[key]
        return None

    def set(self, key: tuple[str, int], data: Any, ttl: Optional[float] = None) -> None:
        """
        Almacena datos en la caché con tiempo de vida configurado.
        """
        duration = ttl if ttl is not None else self.default_ttl
        now = time.time()
        self._cache[key] = {
            "data": data,
            "cached_at": now,
            "expires_at": now + duration,
        }

    def clear(self) -> None:
        """Limpia toda la caché."""
        self._cache.clear()

    @property
    def lock(self) -> asyncio.Lock:
        return self._lock


# Instancia global de caché con TTL de 45 segundos
score_cache = TTLCache(default_ttl=45.0)
