"""Appointment Confirmation Page Object Model."""

from typing import TYPE_CHECKING, final

from ocarina.infra.selenium.mixins import SeleniumTitleMixin
from ocarina.pom.base import POMBase
from selenium.common.exceptions import TimeoutException
from selenium.webdriver.common.by import By
from selenium.webdriver.support import expected_conditions as ec
from selenium.webdriver.support.wait import WebDriverWait

from lib.ext.ocarina.adapters.selenium.cli_getters import get_timeout

if TYPE_CHECKING:
    from selenium.webdriver.remote.webdriver import WebDriver

# Fixed assertion window — independent of --wait-timeout so bumping that flag
# for driver stability doesn't inflate every gap test by the same delta.
_NOT_CONFIRMED_TIMEOUT: float = 10.0


@final
class ConfirmationPage(SeleniumTitleMixin, POMBase):
    """CURA Healthcare appointment confirmation page (section #summary)."""

    _heading = (By.XPATH, "//h2[normalize-space()='Appointment Confirmation']")
    _lbl_facility = (By.ID, "facility")
    _lbl_readmission = (By.ID, "hospital_readmission")
    _lbl_program = (By.ID, "program")
    _lbl_visit_date = (By.ID, "visit_date")
    _lbl_comment = (By.ID, "comment")

    def __init__(self, *, driver: WebDriver) -> None:
        """Initialize confirmation page."""
        self._driver = driver

    def verify(self, *, timeout: float | None = None) -> ConfirmationPage:
        """Verify the confirmation section is visible."""
        resolved = timeout if timeout is not None else get_timeout()
        WebDriverWait(self._driver, resolved).until(
            ec.visibility_of_element_located(self._heading)
        )
        return self

    def verify_facility(self, expected: str) -> ConfirmationPage:
        """Assert the confirmed facility matches the expected value."""
        actual = (
            WebDriverWait(self._driver, get_timeout())
            .until(ec.visibility_of_element_located(self._lbl_facility))
            .text
        )
        if actual != expected:
            msg = f"Facility mismatch: expected '{expected}', got '{actual}'"
            raise AssertionError(msg)
        return self

    def verify_visit_date(self, expected: str) -> ConfirmationPage:
        """Assert the confirmed visit date matches the expected value."""
        actual = (
            WebDriverWait(self._driver, get_timeout())
            .until(ec.visibility_of_element_located(self._lbl_visit_date))
            .text
        )
        if actual != expected:
            msg = f"Visit date mismatch: expected '{expected}', got '{actual}'"
            raise AssertionError(msg)
        return self

    def verify_program(self, expected: str) -> ConfirmationPage:
        """Assert the confirmed healthcare program matches the expected value."""
        actual = (
            WebDriverWait(self._driver, get_timeout())
            .until(ec.visibility_of_element_located(self._lbl_program))
            .text
        )
        if actual != expected:
            msg = f"Program mismatch: expected '{expected}', got '{actual}'"
            raise AssertionError(msg)
        return self

    def verify_comment(self, expected: str) -> ConfirmationPage:
        """Assert the confirmed comment matches the expected value."""
        actual = (
            WebDriverWait(self._driver, get_timeout())
            .until(ec.visibility_of_element_located(self._lbl_comment))
            .text
        )
        if actual != expected:
            msg = f"Comment mismatch: expected '{expected}', got '{actual}'"
            raise AssertionError(msg)
        return self

    def verify_not_confirmed(self, *, timeout: float | None = None) -> ConfirmationPage:
        """Assert booking was rejected: must not navigate to confirmation page."""
        resolved = timeout if timeout is not None else _NOT_CONFIRMED_TIMEOUT
        try:
            WebDriverWait(self._driver, resolved).until(
                ec.url_contains("appointment.php")
            )
        except TimeoutException:
            return self
        msg = "Confirmation appeared — expected rejection but booking was accepted"
        raise AssertionError(msg)

    def verify_readmission_confirmed(self) -> ConfirmationPage:
        """Assert hospital readmission is confirmed as 'Yes'."""
        actual = (
            WebDriverWait(self._driver, get_timeout())
            .until(ec.visibility_of_element_located(self._lbl_readmission))
            .text
        )
        if actual != "Yes":
            msg = f"Readmission mismatch: expected 'Yes', got '{actual}'"
            raise AssertionError(msg)
        return self
