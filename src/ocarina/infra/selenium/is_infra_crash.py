"""Recognise a dead browser in Selenium's errors."""

from selenium.common import (
    InvalidSessionIdException,
    NoSuchDriverException,
    SessionNotCreatedException,
    TimeoutException,
    WebDriverException,
)
from urllib3.exceptions import MaxRetryError, ProtocolError

_CRASH_ERRORS = (
    InvalidSessionIdException,
    NoSuchDriverException,
    SessionNotCreatedException,
    # The driver's own process no longer answers.
    MaxRetryError,
    ProtocolError,
)

# The drivers report a crash as a plain WebDriverException: only its text tells.
_CRASH_MESSAGES = (
    "chrome not reachable",
    "disconnected",
    "failed to decode response from marionette",
    "session deleted",
    "tab crashed",
    "tried to run command without establishing a connection",
    "unable to connect to renderer",
)


def is_selenium_infra_crash(exc: BaseException) -> bool:
    """Tell whether the browser or its driver died.

    A timeout is not a crash: the browser is there, the page is not what was
    expected.
    """
    if isinstance(exc, _CRASH_ERRORS):
        return True
    if not isinstance(exc, WebDriverException) or isinstance(exc, TimeoutException):
        return False
    message = (exc.msg or "").lower()
    return any(needle in message for needle in _CRASH_MESSAGES)
