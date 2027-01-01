"""Login Page Object Model."""

from typing import TYPE_CHECKING, final

from ocarina.custom_errors.test_framework.pages import PageVerificationError
from ocarina.infra.run_seed import get_rng
from ocarina.infra.selenium.mixins import SeleniumTitleMixin
from ocarina.pom.base import POMBase
from selenium.common.exceptions import TimeoutException
from selenium.webdriver.common.by import By
from selenium.webdriver.common.keys import Keys
from selenium.webdriver.support import expected_conditions as ec
from selenium.webdriver.support.wait import WebDriverWait

from constants.urls import LOGIN_URL
from lib.errors import UnexpectedResultError
from lib.ext.ocarina.adapters.selenium.cli_getters import get_timeout

if TYPE_CHECKING:
    from ocarina.custom_types.effect import Effect
    from ocarina.ports.ilogger import ILogger
    from selenium.webdriver.remote.webdriver import WebDriver


@final
class LoginPage(SeleniumTitleMixin, POMBase):
    """CURA Healthcare login page."""

    _txt_username = (By.ID, "txt-username")
    _txt_password = (By.ID, "txt-password")
    _btn_login = (By.CSS_SELECTOR, "button[type='submit']")
    _link_history = (By.XPATH, "//a[contains(text(), 'History')]")
    _alert_danger = (By.CSS_SELECTOR, "p.lead.text-danger")

    def __init__(
        self, *, driver: WebDriver, logger: ILogger, url: str = LOGIN_URL
    ) -> None:
        """Initialize login page."""
        self._driver = driver
        self._logger = logger
        self._url = url
        self._submit_dispatchers: dict[str, Effect] = {
            "click_login_button": lambda: (
                WebDriverWait(self._driver, get_timeout())
                .until(ec.element_to_be_clickable(self._btn_login))
                .click()
            ),
            "enter_on_username_field": lambda: (
                WebDriverWait(self._driver, get_timeout())
                .until(ec.element_to_be_clickable(self._txt_username))
                .send_keys(Keys.ENTER)
            ),
            "enter_on_password_field": lambda: (
                WebDriverWait(self._driver, get_timeout())
                .until(ec.element_to_be_clickable(self._txt_password))
                .send_keys(Keys.ENTER)
            ),
            "enter_on_focused_login_button": lambda: (
                WebDriverWait(self._driver, get_timeout())
                .until(ec.element_to_be_clickable(self._btn_login))
                .send_keys(Keys.ENTER)
            ),
        }

    def open(self) -> LoginPage:
        """Open the login page."""
        self._driver.get(self._url)
        return self

    def enter_username(self, username: str) -> LoginPage:
        """Enter username."""
        WebDriverWait(self._driver, get_timeout()).until(
            ec.element_to_be_clickable(self._txt_username)
        ).send_keys(username)
        return self

    def enter_password(self, password: str) -> LoginPage:
        """Enter password."""
        WebDriverWait(self._driver, get_timeout()).until(
            ec.element_to_be_clickable(self._txt_password)
        ).send_keys(password)
        return self

    def submit_login(self) -> LoginPage:
        """Submit the login form via a randomly selected interaction path."""
        chosen = get_rng().choice(list(self._submit_dispatchers))
        # Before the act: a submission that fails must still say which path it took.
        self._logger.info("Submit path of the login form: %s", chosen)
        self._submit_dispatchers[chosen]()
        return self

    def verify(self, *, timeout: float | None = None) -> LoginPage:
        """Verify we're on the login page by checking for login form."""
        resolved_timeout = timeout if timeout is not None else get_timeout()
        try:
            WebDriverWait(self._driver, resolved_timeout).until(
                ec.presence_of_element_located(self._txt_username)
            )
        except TimeoutException as exc:
            msg = "The login form is not displayed"
            raise PageVerificationError(msg) from exc
        return self

    def verify_login_success(self) -> LoginPage:
        """Verify login was successful by checking for History link."""
        timeout = get_timeout()
        WebDriverWait(self._driver, timeout).until(
            ec.presence_of_element_located(self._link_history)
        )
        return self

    def verify_login_failed(self) -> LoginPage:
        """Verify login failure error message is displayed."""
        timeout = get_timeout()
        try:
            WebDriverWait(self._driver, timeout).until(
                ec.visibility_of_element_located(self._alert_danger)
            )
        except TimeoutException as exc:
            if self._driver.find_elements(*self._link_history):
                msg = "CURA opened a session with wrong credentials"
                raise UnexpectedResultError(msg) from exc
            msg = "The login page shows no error message"
            raise PageVerificationError(msg) from exc
        return self
