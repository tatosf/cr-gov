import ssl
import time
from pathlib import Path
from typing import Any

import certifi
import httpx

# The Asamblea server omits this intermediate certificate, so we add it to the chain.
_tls = ssl.create_default_context(cafile=certifi.where())
_tls.load_verify_locations(Path(__file__).with_name("globalsign-intermedio.crt"))

_client = httpx.Client(
    verify=_tls,
    timeout=45,
    follow_redirects=True,
    headers={"User-Agent": "GobiernoCR (+https://github.com/tatosf/cr-gov)"},
)


class SourceError(Exception):
    """A source answered, but with something we should not publish."""


def require(condition: bool, message: str) -> None:
    if not condition:
        raise SourceError(message)


def fetch(url: str, *, method: str = "GET", **kwargs: Any) -> httpx.Response:
    """Request with three attempts. Temporal retries whole sources; this covers one flaky call among many."""
    for attempt in range(3):
        time.sleep(1.5 * attempt)
        try:
            res = _client.request(method, url, **kwargs)
            if res.status_code < 500 and res.status_code != 429:
                return res.raise_for_status()
            error: Exception = SourceError(f"HTTP {res.status_code} from {url}")
        except httpx.TransportError as e:
            error = e
    raise error
