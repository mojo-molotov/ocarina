"""Transient error types (errors that trigger automatic retry).

Only failures that a second attempt can cure belong here: a cold dyno, a network
blip, a driver hiccup, a page that did not arrive in time. A deterministic finding
must never be listed, nor a wrong result, even one that comes and goes: a retry would
turn it green. `KnownGapError` and `UnexpectedResultError` (`src/lib/errors.py`) are
plain `Exception`s on purpose, so they can never be matched here.
"""

from ocarina.custom_errors.test_framework.pages import PageVerificationError
from selenium.common.exceptions import WebDriverException
from urllib3.exceptions import ReadTimeoutError

from lib.errors import HttpErrorPageReachedError

transient_errors: tuple[type[Exception], ...] = (
    HttpErrorPageReachedError,
    PageVerificationError,
    WebDriverException,
    ReadTimeoutError,
)
