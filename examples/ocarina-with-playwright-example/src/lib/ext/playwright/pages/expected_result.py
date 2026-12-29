"""Tell a wrong result from a page that did not arrive."""

from contextlib import contextmanager
from typing import TYPE_CHECKING

from playwright.sync_api import TimeoutError as PlaywrightTimeoutError

from lib.custom_errors.unexpected_result import UnexpectedResultError

if TYPE_CHECKING:
    from collections.abc import Iterator


@contextmanager
def expected_result(description: str) -> Iterator[None]:
    """Turn a wait that times out into an ``UnexpectedResultError``.

    For the checks made on a page that has already arrived. Left alone, the
    timeout is a ``playwright.sync_api.Error``, so the whole test is retried.
    """
    try:
        yield
    except PlaywrightTimeoutError as exc:
        msg = f"Expected: {description}."
        raise UnexpectedResultError(msg) from exc
