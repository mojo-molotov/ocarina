"""Transient errors tuple.

Only what a second attempt can cure: something did not arrive in time, the browser
died.
``UnexpectedResultError`` stays out: see its docstring.
"""

from ocarina.custom_errors.test_framework.driver_died import DriverDiedError
from ocarina.custom_errors.test_framework.pages import PageVerificationError
from playwright.sync_api import Error as PlaywrightError

from lib.custom_errors.http import HttpErrorPageReachedError
from lib.custom_errors.transient_error import TransientError

transient_errors = (
    HttpErrorPageReachedError,
    PageVerificationError,
    PlaywrightError,
    DriverDiedError,
    TransientError,
)
