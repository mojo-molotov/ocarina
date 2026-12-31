"""Adapters: which errors of Selenium and Playwright mean a dead browser."""

# ruff: noqa: S101, D103

import allure
import pytest
from playwright.sync_api import Error as PlaywrightError
from playwright.sync_api import TimeoutError as PlaywrightTimeoutError
from selenium.common import (
    InvalidSessionIdException,
    NoSuchElementException,
    TimeoutException,
    WebDriverException,
)

from ocarina.infra.playwright.is_infra_crash import is_playwright_infra_crash
from ocarina.infra.selenium.is_infra_crash import is_selenium_infra_crash

EPIC = "Attempts"
FEATURE = "Crashes of the browser"
LAYER = "unit"


@allure.epic(EPIC)  # type: ignore[no-untyped-call,untyped-decorator]
@allure.feature(FEATURE)  # type: ignore[no-untyped-call,untyped-decorator]
@allure.label("layer", LAYER)  # type: ignore[no-untyped-call,untyped-decorator]
@allure.title("Selenium: dead browser or not")  # type: ignore[no-untyped-call,untyped-decorator]
@pytest.mark.parametrize(
    ("kind", "message", "expected"),
    [
        (InvalidSessionIdException, "invalid session id", True),
        (WebDriverException, "unknown error: tab crashed", True),
        (WebDriverException, "disconnected: not connected to DevTools", True),
        (WebDriverException, "unknown error: net::ERR_NAME_NOT_RESOLVED", False),
        (WebDriverException, None, False),
        (TimeoutException, "the text 'tab crashed' did not show up", False),
        (NoSuchElementException, "no such element", False),
        (ValueError, "tab crashed", False),
    ],
)
def test_selenium(
    kind: type[Exception],
    message: str | None,
    expected: bool,  # noqa: FBT001
) -> None:
    # The message is its own parameter: Allure shows no message of an exception, and
    # took two of these cases for the same one.
    assert is_selenium_infra_crash(kind(message)) is expected


@allure.epic(EPIC)  # type: ignore[no-untyped-call,untyped-decorator]
@allure.feature(FEATURE)  # type: ignore[no-untyped-call,untyped-decorator]
@allure.label("layer", LAYER)  # type: ignore[no-untyped-call,untyped-decorator]
@allure.title("Playwright: dead browser or not")  # type: ignore[no-untyped-call,untyped-decorator]
@pytest.mark.parametrize(
    ("exc", "expected"),
    [
        (PlaywrightError("Target page, context or browser has been closed"), True),
        (PlaywrightError("Page.title: Target crashed"), True),
        (PlaywrightError("Page.goto: net::ERR_NAME_NOT_RESOLVED"), False),
        (PlaywrightError("strict mode violation\nCall log: 'Target crashed'"), False),
        (PlaywrightTimeoutError("Timeout 5000ms exceeded: Target crashed"), False),
        (ValueError("Target crashed"), False),
    ],
)
def test_playwright(exc: Exception, expected: bool) -> None:  # noqa: FBT001
    assert is_playwright_infra_crash(exc) is expected
