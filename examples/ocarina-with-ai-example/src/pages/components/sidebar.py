"""Sidebar — the site-wide navigation component.

CURA's sidebar (`#sidebar-wrapper`, the `#menu-toggle` button, and the
Home / History / Profile / Logout / Login links) is rendered by
`page_template.php` on *every* page, authenticated or not. It belongs to no
single page, so it is modelled as a shared **component** under
`pages/components/` rather than being parked on one page object.
"""

from typing import TYPE_CHECKING, final

from ocarina.custom_errors.test_framework.pages import PageVerificationError
from ocarina.infra.selenium.mixins import SeleniumTitleMixin
from ocarina.pom.base import POMBase
from selenium.common.exceptions import TimeoutException
from selenium.webdriver.common.by import By
from selenium.webdriver.support import expected_conditions as ec
from selenium.webdriver.support.wait import WebDriverWait

from constants.urls import LOGOUT_URL
from lib.ext.ocarina.adapters.selenium.cli_getters import get_timeout

if TYPE_CHECKING:
    from selenium.webdriver.remote.webdriver import WebDriver


@final
class Sidebar(SeleniumTitleMixin, POMBase):
    """CURA's site-wide sidebar navigation, present on every page."""

    _menu_toggle = (By.ID, "menu-toggle")
    _link_home = (By.XPATH, "//nav[@id='sidebar-wrapper']//a[normalize-space()='Home']")
    _link_history = (
        By.CSS_SELECTOR,
        "#sidebar-wrapper a[href='history.php#history']",
    )
    _link_profile = (
        By.CSS_SELECTOR,
        "#sidebar-wrapper a[href='profile.php#profile']",
    )
    _link_logout = (
        By.CSS_SELECTOR,
        "#sidebar-wrapper a[href='authenticate.php?logout']",
    )
    _link_login = (
        By.CSS_SELECTOR,
        "#sidebar-wrapper a[href='profile.php#login']",
    )

    def __init__(self, *, driver: WebDriver) -> None:
        """Initialize the sidebar component."""
        self._driver = driver

    def verify(self, *, timeout: float | None = None) -> Sidebar:
        """Verify the site-wide sidebar toggle is present."""
        resolved = timeout if timeout is not None else get_timeout()
        try:
            WebDriverWait(self._driver, resolved).until(
                ec.presence_of_element_located(self._menu_toggle)
            )
        except TimeoutException as exc:
            msg = "The sidebar is not on the page"
            raise PageVerificationError(msg) from exc
        return self

    def _open_and_click(self, link: tuple[str, str]) -> Sidebar:
        """Slide the sidebar in via `#menu-toggle`, then click `link`.

        Waiting for `link` to be `element_to_be_clickable` covers the slide-in
        animation — no fixed sleep, no browser-specific handling. Every sidebar
        link is a plain `<a href>`, so the click triggers an ordinary
        navigation (the inline `onclick` only closes the menu).
        """
        timeout = get_timeout()
        WebDriverWait(self._driver, timeout).until(
            ec.element_to_be_clickable(self._menu_toggle)
        ).click()
        WebDriverWait(self._driver, timeout).until(
            ec.element_to_be_clickable(link)
        ).click()
        return self

    def go_home(self) -> Sidebar:
        """Open the sidebar and click the Home link."""
        return self._open_and_click(self._link_home)

    def go_to_history(self) -> Sidebar:
        """Open the sidebar and click the History link."""
        return self._open_and_click(self._link_history)

    def go_to_profile(self) -> Sidebar:
        """Open the sidebar and click the Profile link."""
        return self._open_and_click(self._link_profile)

    def go_to_login(self) -> Sidebar:
        """Open the sidebar and click the Login link (shown when logged out)."""
        return self._open_and_click(self._link_login)

    def logout(self) -> Sidebar:
        """Log out by navigating directly to the logout URL.

        The direct path for logout-as-setup/teardown: `driver.get()` is a plain
        WebDriver navigation with no event-handler dependency and blocks until
        the server's redirect lands. `authenticate.php?logout` calls
        `_f::logout()` (CURA `functions.php`) — `session_unset()` +
        `session_destroy()`, then a redirect to the home page. The
        sidebar-click path (`logout_via_sidebar`) is exercised by the test that
        owns logout; every other caller uses this one.
        """
        self._driver.get(LOGOUT_URL)
        return self

    def logout_via_sidebar(self) -> Sidebar:
        """Log out the way a user does — open the sidebar, click the Logout link.

        The Logout link is a plain `<a href="authenticate.php?logout">`, so the
        click triggers an ordinary navigation — no jQuery dispatches the logout
        itself. A probe confirmed this path is reliable in headless Chrome once
        the consumer password manager is off (see `create_drivers_pool.py`) —
        the earlier "jQuery dispatch race" was the password-breach modal
        misdiagnosed.
        """
        return self._open_and_click(self._link_logout)
