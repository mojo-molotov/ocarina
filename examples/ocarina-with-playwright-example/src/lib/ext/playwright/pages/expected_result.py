"""Say what was expected when a wait times out."""

from contextlib import contextmanager
from typing import TYPE_CHECKING

from playwright.sync_api import TimeoutError as PlaywrightTimeoutError

from lib.custom_errors.transient_error import TransientError

if TYPE_CHECKING:
    from collections.abc import Iterator


@contextmanager
def expected_result(description: str) -> Iterator[None]:
    """Name what did not show up in time, and let the test be retried.

    A timeout does not prove a wrong result: the page can be slow, or one of the
    Igoristan's random errors came first. A journey must not go red for that, and a
    real defect stays red after the last attempt. When the page **shows** a wrong
    value, compare it and raise ``UnexpectedResultError``.
    """
    try:
        yield
    except PlaywrightTimeoutError as exc:
        msg = f"Not seen in time: {description}."
        raise TransientError(msg) from exc
