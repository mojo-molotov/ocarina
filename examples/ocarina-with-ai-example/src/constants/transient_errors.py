"""Transient error types (errors that trigger automatic retry).

Only genuinely flaky failures belong here — network blips, driver hiccups. A
deterministic finding must never be listed: retrying it just burns attempts and
hides the result. `BackForwardCacheExposureError` (`src/lib/errors.py`) is the
worked example — it is a plain `Exception`, not a `WebDriverException`, on
purpose, so it can never be matched here.
"""

from selenium.common.exceptions import WebDriverException
from urllib3.exceptions import ReadTimeoutError

transient_errors: tuple[type[Exception], ...] = (WebDriverException, ReadTimeoutError)
