"""Recognise a dead browser in Playwright's errors."""

from playwright.sync_api import Error
from playwright.sync_api import TimeoutError as PlaywrightTimeoutError

# Playwright has no public class for a crash: only the text tells.
_CRASH_MESSAGES = (
    "browser has been closed",
    "connection closed while reading from the driver",
    "executable doesn't exist",
    "page crashed",
    "target closed",
    "target crashed",
)


def is_playwright_infra_crash(exc: BaseException) -> bool:
    """Tell whether the browser or its driver died.

    A timeout is not a crash: the browser is there, the page is not what was
    expected.
    """
    if not isinstance(exc, Error) or isinstance(exc, PlaywrightTimeoutError):
        return False
    # The next lines are Playwright's call log: they can quote the page.
    headline = exc.message.partition("\n")[0].lower()
    return any(needle in headline for needle in _CRASH_MESSAGES)
