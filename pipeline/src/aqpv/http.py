"""Cliente HTTP educado: un ritmo máximo de peticiones y reintentos con espera."""

from __future__ import annotations

import time

import httpx

# Los ficheros estáticos de congreso.es devuelven 403 a cualquier User-Agent que no
# sea de navegador (comprobado con el de curl y con uno propio del proyecto).
BROWSER_UA = (
    "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) "
    "Chrome/130.0 Safari/537.36"
)


class Http:
    def __init__(self, min_interval: float = 0.3, retries: int = 3, user_agent: str = BROWSER_UA):
        self.client = httpx.Client(
            headers={"User-Agent": user_agent}, follow_redirects=True, timeout=30
        )
        self.min_interval = min_interval
        self.retries = retries
        self._last = 0.0

    def get(self, url: str) -> bytes:
        return self._request("GET", url)

    def post(self, url: str, data: dict[str, str]) -> bytes:
        # El fragmento (#...) solo sirve para distinguir capturas en el manifiesto.
        return self._request("POST", url.split("#", 1)[0], data=data)

    def _request(self, method: str, url: str, **kwargs) -> bytes:
        for attempt in range(self.retries + 1):
            wait = self._last + self.min_interval - time.monotonic()
            if wait > 0:
                time.sleep(wait)
            self._last = time.monotonic()
            try:
                r = self.client.request(method, url, **kwargs)
                if r.status_code < 500:
                    r.raise_for_status()
                    return r.content
                error: Exception = httpx.HTTPStatusError(
                    f"{r.status_code} en {url}", request=r.request, response=r
                )
            except httpx.TransportError as e:
                error = e
            if attempt == self.retries:
                raise error
            time.sleep(2**attempt)
        raise AssertionError("unreachable")

    def close(self) -> None:
        self.client.close()
