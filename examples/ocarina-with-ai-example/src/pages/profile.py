"""Patient Profile Page Object Model."""

from typing import TYPE_CHECKING, final

from ocarina.custom_errors.test_framework.pages import PageVerificationError
from ocarina.infra.selenium.mixins import SeleniumTitleMixin
from ocarina.pom.base import POMBase
from selenium.common.exceptions import TimeoutException
from selenium.webdriver.common.by import By
from selenium.webdriver.support import expected_conditions as ec
from selenium.webdriver.support.wait import WebDriverWait

from constants.urls import PROFILE_URL
from lib.errors import UnexpectedResultError
from lib.ext.ocarina.adapters.selenium.cli_getters import get_timeout

if TYPE_CHECKING:
    from selenium.webdriver.remote.webdriver import WebDriver


@final
class ProfilePage(SeleniumTitleMixin, POMBase):
    """CURA Healthcare patient profile page (section #profile)."""

    _section = (By.ID, "profile")
    _login_section = (By.ID, "login")

    def __init__(self, *, driver: WebDriver, url: str = PROFILE_URL) -> None:
        """Initialize profile page."""
        self._driver = driver
        self._url = url

    def open(self) -> ProfilePage:
        """Open the profile page."""
        self._driver.get(self._url)
        return self

    def verify(self, *, timeout: float | None = None) -> ProfilePage:
        """Verify the profile section is loaded."""
        resolved = timeout if timeout is not None else get_timeout()
        try:
            WebDriverWait(self._driver, resolved).until(
                ec.presence_of_element_located(self._section)
            )
        except TimeoutException as exc:
            msg = "The profile section is not displayed"
            raise PageVerificationError(msg) from exc
        return self

    def _shows(self, locator: tuple[str, str]) -> bool:
        """Tell whether the element is on screen now. A timeout alone proves nothing."""
        return any(el.is_displayed() for el in self._driver.find_elements(*locator))

    def verify_profile_inaccessible(self) -> ProfilePage:
        """Assert login section shown instead of profile (unauthenticated access)."""
        try:
            WebDriverWait(self._driver, get_timeout()).until(
                ec.visibility_of_element_located(self._login_section)
            )
        except TimeoutException as exc:
            if self._shows(self._section):
                msg = "The profile opened without a login"
                raise UnexpectedResultError(msg) from exc
            msg = "The login that protects the profile is not displayed"
            raise PageVerificationError(msg) from exc
        return self

    def verify_has_no_form_fields(self) -> ProfilePage:
        """Assert profile section has no editable form fields."""
        count = self._driver.execute_script(
            "return document.querySelectorAll("
            "'#profile input, #profile textarea, #profile select').length;"
        )
        if count != 0:
            msg = f"Profile section has {count} editable field(s); expected none"
            raise UnexpectedResultError(msg, expected=0, actual=count)
        return self
