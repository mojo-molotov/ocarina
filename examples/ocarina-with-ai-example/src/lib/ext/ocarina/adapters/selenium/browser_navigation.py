"""Browser navigation mixin for Selenium Page Object Models."""

import contextlib
from typing import TYPE_CHECKING, Self

from selenium.common.exceptions import TimeoutException
from selenium.webdriver.support import expected_conditions as ec
from selenium.webdriver.support.wait import WebDriverWait

from lib.ext.ocarina.adapters.selenium.cli_getters import get_timeout

if TYPE_CHECKING:
    from selenium.webdriver.remote.webdriver import WebDriver

# `forward()` answers at once when there is a page to go to.
_FORWARD_WINDOW: float = 2.0


class SeleniumBackAndForwardNavigationMixin:
    """Adds browser back/forward navigation to a Selenium POM.

    The concrete class must set self._driver in its __init__.
    """

    _driver: WebDriver

    def navigate_back(self) -> Self:
        """Navigate back via browser history and wait for navigation to settle."""
        pre_url = self._driver.current_url
        self._driver.back()
        WebDriverWait(self._driver, get_timeout()).until(ec.url_changes(pre_url))
        return self

    def navigate_forward(self) -> Self:
        """Navigate forward via browser history and wait for navigation to settle.

        No-op when already at the latest history entry: a server-side 302 redirect
        during a prior back() call may collapse the forward entry, leaving nothing
        to go forward to. This is not a failure — the method silently returns self.
        """
        pre_url = self._driver.current_url
        self._driver.forward()
        with contextlib.suppress(TimeoutException):
            WebDriverWait(self._driver, _FORWARD_WINDOW).until(ec.url_changes(pre_url))
        return self
