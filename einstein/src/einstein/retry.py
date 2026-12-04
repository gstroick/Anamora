"""Retry with exponential backoff, then dead-letter (Coding Standards section 4.5)."""
from __future__ import annotations
from typing import Callable, List, TypeVar
from .errors import IntegrationError

T = TypeVar("T")


def call_with_retry(fn: Callable[[], T], attempts: int, sleep: Callable[[float], None],
                    dead_letter: List[dict], key: str, base_delay: float = 1.0) -> T:
    """Run `fn`; retry only retryable errors with delay base*2^n. After the last failure,
    append {key, error_code} (no PHI) to `dead_letter` and re-raise."""
    for n in range(attempts):
        try:
            return fn()
        except IntegrationError as e:
            if n == attempts - 1:
                dead_letter.append({"key": key, "error": e.code})
                raise
            sleep(base_delay * (2 ** n))
    raise AssertionError("unreachable")
