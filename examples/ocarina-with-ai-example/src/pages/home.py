"""Home Page Object Model."""

from typing import TYPE_CHECKING, final

from ocarina.custom_errors.test_framework.pages import PageVerificationError
from ocarina.infra.selenium.mixins import SeleniumTitleMixin
from ocarina.pom.base import POMBase
from selenium.common.exceptions import TimeoutException
from selenium.webdriver.common.by import By
from selenium.webdriver.support import expected_conditions as ec
from selenium.webdriver.support.wait import WebDriverWait

from constants.urls import HOME_URL
from lib.ext.ocarina.adapters.selenium.cli_getters import get_timeout

if TYPE_CHECKING:
    from selenium.webdriver.remote.webdriver import WebDriver


@final
class HomePage(SeleniumTitleMixin, POMBase):
    """CURA Healthcare homepage (unauthenticated landing page)."""

    _cta_make_appointment = (By.XPATH, "//a[normalize-space()='Make Appointment']")

    def __init__(self, *, driver: WebDriver, url: str = HOME_URL) -> None:
        """Initialize home page."""
        self._driver = driver
        self._url = url

    def open(self) -> HomePage:
        """Open the CURA homepage."""
        self._driver.get(self._url)
        return self

    def verify(self, *, timeout: float | None = None) -> HomePage:
        """Verify the homepage CTA is present (unauthenticated state)."""
        resolved = timeout if timeout is not None else get_timeout()
        try:
            WebDriverWait(self._driver, resolved).until(
                ec.presence_of_element_located(self._cta_make_appointment)
            )
        except TimeoutException as exc:
            msg = "The homepage is not displayed: no Make Appointment button"
            raise PageVerificationError(msg) from exc
        return self
